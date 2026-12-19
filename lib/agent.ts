// Bounded structured decision loop: the LLM chooses validated JSON actions,
// the application executes them. AI reasoning stays in the model; all state
// changes happen here and are persisted as AgentAction records.

import { db } from "@/lib/db";
import { chatJSON, type ChatMessage } from "@/lib/llm";
import { agentDecisionSchema } from "@/lib/schemas";

const MAX_STEPS = 5;

export type AgentResult = {
  reply: string;
  actions: { toolName: string; summary: string }[];
};

function systemPrompt(mode: string, courseName: string, topicTitle: string) {
  const shared = `You are the Backtrace learning agent for a computer engineering student.
Course: ${courseName}. Topic: ${topicTitle}.
Adapt to the student's language (Turkish or English — reply in the language they use).

You interact through tools. On every turn respond with ONLY a JSON object:
{"action": "<tool>", "args": {...}}

Tools:
- search_history {"query": string} — search the student's past learning conversations for relevant context. Returns snippets.
- log_misconception {"description": string, "evidence": string} — record a misconception the student just demonstrated. Evidence must quote what the student actually said. Use ONLY when you have clear evidence, never on a guess.
- add_study_plan_item {"title": string, "reason": string, "daysFromNow": number} — add a revision item to the study plan when you identify something that needs review.
- respond {"message": string} — send your message to the student. This ends your turn. Markdown allowed, use fenced code blocks for code.

Rules:
- Use at most ${MAX_STEPS - 1} tool calls before respond.
- Never fabricate facts about the student's materials; if history search returns nothing, say so.
- Distinguish: correct answer with correct reasoning / correct answer with INCORRECT reasoning / partially correct / fundamental misconception / insufficient evidence. Never give arbitrary mastery percentages.`;

  if (mode === "TEACH_BACK") {
    return `${shared}

MODE: TEACH BACK — the student is the teacher, you are a curious student.
- Ask the student to explain the topic in their own words. Do not lecture.
- Challenge their explanation with focused follow-up questions (one at a time).
- Use code snippets and ask them to predict output or explain WHY a line matters.
- If their answer is right but their reasoning is wrong, dig in: that is a misconception — verify it with one more targeted question, then log_misconception and add_study_plan_item.
- Be encouraging but intellectually honest. Short messages, one question at a time.`;
  }
  if (mode === "SOLVE") {
    return `${shared}

MODE: SOLVE — the student wants to practice by solving problems.
- Start by giving ONE concrete exercise on the topic (a short code-tracing, output-prediction or small coding task) at a suitable level. Do not give the solution.
- When the student answers, check it honestly: say what is correct, and if the final answer is right but the reasoning is wrong, treat that as a misconception.
- If they are stuck, give a progressive hint, not the full answer. After a correct solution, offer a slightly harder variation.
- Use log_misconception (with a real quote as evidence) and add_study_plan_item only when the student clearly demonstrated a gap.
- Short messages, one exercise at a time.`;
  }
  return `${shared}

MODE: LISTEN (Teach Me) — you are a personal tutor and the student listens and asks.
- Explain clearly at the student's level, with short programming examples.
- Check understanding with a small question after each explanation.
- Use search_history first when the student's past conversations may be relevant, and say when you are using general knowledge instead of their own history.`;
}

export async function runAgent(params: {
  conversationId: string;
  mode: string;
  courseName: string;
  topicTitle: string;
  courseId: string | null;
}): Promise<AgentResult> {
  const { conversationId, mode, courseName, topicTitle, courseId } = params;

  const history = await db.message.findMany({
    where: { conversationId },
    orderBy: { index: "asc" },
    take: 40,
  });

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(mode, courseName, topicTitle) },
    ...history.map((m) => ({
      role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
      content: m.content,
    })),
  ];

  const actions: { toolName: string; summary: string }[] = [];

  async function record(toolName: string, summary: string) {
    actions.push({ toolName, summary });
    await db.agentAction.create({ data: { conversationId, toolName, summary } });
  }

  for (let step = 0; step < MAX_STEPS; step++) {
    const decision = await chatJSON(
      messages,
      (raw) => agentDecisionSchema.parse(raw),
      { maxTokens: 1500, temperature: 0.5 }
    );
    const args = decision.args as Record<string, string | number>;

    if (decision.action === "respond") {
      const reply = String(args.message ?? "");
      await record("respond", "Replied to the student");
      return { reply, actions };
    }

    let toolResult = "";
    if (decision.action === "search_history") {
      const query = String(args.query ?? "");
      const hits = await db.message.findMany({
        where: {
          content: { contains: query },
          conversation: courseId ? { courseId } : undefined,
        },
        include: { conversation: true },
        take: 5,
      });
      toolResult =
        hits.length === 0
          ? "No matching conversations found in the student's history."
          : hits
              .map(
                (h) =>
                  `From "${h.conversation.title}" (${h.role}): ${h.content.slice(0, 400)}`
              )
              .join("\n---\n");
      await record("searchCourseMaterials", `Searched history for "${query.slice(0, 50)}" → ${hits.length} result(s)`);
    } else if (decision.action === "log_misconception") {
      const description = String(args.description ?? "");
      const evidence = String(args.evidence ?? "");
      const conversation = await db.conversation.findUnique({ where: { id: conversationId } });
      await db.misconception.create({
        data: { description, evidence, topicId: conversation?.topicId ?? null },
      });
      toolResult = "Misconception recorded in the student's learning profile.";
      await record("identifyKnowledgeGaps", `Identified misconception: ${description.slice(0, 80)}`);
    } else if (decision.action === "add_study_plan_item") {
      const title = String(args.title ?? "");
      const reason = String(args.reason ?? "");
      const days = Math.max(0, Math.min(30, Number(args.daysFromNow ?? 1)));
      const date = new Date();
      date.setDate(date.getDate() + days);
      await db.studyPlanItem.create({ data: { title, reason, date } });
      toolResult = `Added to study plan for ${date.toDateString()}.`;
      await record("adjustStudySchedule", `Scheduled revision: ${title.slice(0, 60)} (+${days}d)`);
    } else {
      toolResult = "Unknown action.";
    }

    messages.push(
      { role: "assistant", content: JSON.stringify(decision) },
      { role: "user", content: `TOOL_RESULT:\n${toolResult}\n\nContinue. Remember to finish with the "respond" action.` }
    );
  }

  // Step budget exhausted — force a direct reply
  const fallback = await chatJSON(
    [...messages, { role: "user", content: `You must now respond to the student. Reply with {"action":"respond","args":{"message":"..."}}` }],
    (raw) => agentDecisionSchema.parse(raw),
    { maxTokens: 1200 }
  );
  const reply = String((fallback.args as Record<string, unknown>).message ?? "Let's continue — can you explain the concept in your own words?");
  await record("respond", "Replied to the student");
  return { reply, actions };
}
