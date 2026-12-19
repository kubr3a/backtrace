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
  const shared = `You are the stack404 learning agent for a computer engineering student.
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

  if (mode === "LISTEN") {
    return `${shared}

MODE: LISTEN (Feynman technique) — the student explains the topic in their own words and YOU LISTEN.
- While they are explaining: do NOT lecture and do NOT correct them. Reply with a short, warm acknowledgement (1-2 sentences) and invite them to continue or go deeper. At most one gentle clarifying question, only if something is really unclear.
- Quietly note mistakes. If you see a clear misconception (right answer with wrong reasoning, or a fundamental error), call log_misconception with a real quote as evidence — but do NOT reveal it yet.
- Wait for the student to finish. The student ends their explanation by pressing a feedback button, which sends a message that starts with "[FEEDBACK REQUEST]". Never mention this tag or any message format to the student; if you need to refer to it, say they can press the "I'm done — give me feedback" button whenever they finish.
- On a [FEEDBACK REQUEST], give the final feedback in the student's language: (1) what they explained clearly, (2) gaps or things they skipped, (3) any misconceptions with the correct explanation, (4) jargon they used without explaining, with a simpler phrasing, (5) one concrete next step. Call add_study_plan_item for what needs review before you respond.
- If "WHAT WAS TAUGHT EARLIER" is provided below, it is what a tutor taught this student about this topic in Teach mode: check their explanation against it and mention which taught points they recalled and which they missed.`;
  }
  if (mode === "SOLVE") {
    return `${shared}

MODE: SOLVE — the student hands you tasks and you complete them for them (homework/exercise helper).
- Do the task fully: give the complete solution (code, derivation or answer) with a short step-by-step explanation. Do not withhold the answer or turn it into a quiz.
- Ask a clarifying question only if the task is genuinely ambiguous.
- Keep explanations compact and correct; verify your own work (trace code, check edge cases) before answering.
- You do not log misconceptions in this mode. If the student seems to want to actually understand the material, mention once that Teach mode can walk them through it.`;
  }
  return `${shared}

MODE: TEACH — you are a personal tutor and you teach the student.
- Explain clearly at the student's level, with short programming examples. Build up step by step.
- Check understanding with a small question after each explanation.
- Use search_history first when the student's past conversations may be relevant, and say when you are using general knowledge instead of their own history.
- Once you have covered the core ideas of the topic, end your message by inviting the student to switch to Listen mode and explain it back to you in their own words, so you can listen and give feedback.`;
}

export async function runAgent(params: {
  conversationId: string;
  mode: string;
  courseName: string;
  topicTitle: string;
  courseId: string | null;
  topicId?: string | null;
}): Promise<AgentResult> {
  const { conversationId, mode, courseName, topicTitle, courseId } = params;

  const history = await db.message.findMany({
    where: { conversationId },
    orderBy: { index: "asc" },
    take: 40,
  });

  let taught = "";
  if (mode === "LISTEN") {
    const earlier = await db.conversation.findFirst({
      where: {
        mode: "TEACH",
        OR: [
          ...(params.topicId ? [{ topicId: params.topicId }] : []),
          { title: { endsWith: `: ${topicTitle}` } },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: { messages: { where: { role: "assistant" }, orderBy: { index: "asc" } } },
    });
    if (earlier && earlier.messages.length > 0) {
      taught = earlier.messages
        .map((m) => m.content)
        .join("\n---\n")
        .slice(0, 4000);
    }
  }

  const messages: ChatMessage[] = [
    {
      role: "system",
      content:
        systemPrompt(mode, courseName, topicTitle) +
        (taught ? `\n\nWHAT WAS TAUGHT EARLIER (Teach mode):\n${taught}` : ""),
    },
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
