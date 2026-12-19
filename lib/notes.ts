import { db } from "@/lib/db";
import { chatJSON } from "@/lib/llm";
import { noteSchema } from "@/lib/schemas";

export async function generateNoteForConversation(conversationId: string) {
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    include: {
      course: true,
      topic: true,
      messages: { orderBy: { index: "asc" } },
    },
  });
  if (!conversation) throw new Error("Conversation not found");

  const transcript = conversation.messages
    .map((m) => `${m.role === "user" ? "STUDENT" : "AI"}: ${m.content.slice(0, 2500)}`)
    .join("\n\n")
    .slice(0, 24000);

  const generated = await chatJSON(
    [
      {
        role: "system",
        content: `You turn a student's learning conversation into a concise, structured study note for exam preparation. Do NOT copy the raw transcript. Write the note in the same language the student used in the conversation.

The markdown note must use this structure (omit sections with no content):
# <Topic title>
## Concept
(clear 2-4 sentence explanation)
## Key definitions
(bullet list)
## Code examples
(only the most instructive snippets, in fenced code blocks with language)
## Watch out — your misconceptions
(things THIS student got wrong or asked about repeatedly, with the corrected explanation)
## Review questions
(3-5 short questions to self-test)
## Suggested next review
(a single line, e.g. "Review in 3 days")

Also extract misconceptions: statements where the student showed incorrect or incomplete understanding. For each give a short description and the evidence (what the student said). Empty array if none.

Respond ONLY with JSON: {"title": "...", "markdown": "...", "misconceptions": [{"description": "...", "evidence": "..."}]}`,
      },
      {
        role: "user",
        content: `Course: ${conversation.course?.name ?? "Unknown"}\nTopic: ${
          conversation.topic?.title ?? conversation.title
        }\n\nConversation:\n${transcript}`,
      },
    ],
    (raw) => noteSchema.parse(raw),
    { maxTokens: 3000 }
  );

  const note = await db.note.create({
    data: {
      title: generated.title,
      markdown: generated.markdown,
      courseId: conversation.courseId,
      topicId: conversation.topicId,
      conversationId: conversation.id,
    },
  });

  for (const m of generated.misconceptions) {
    await db.misconception.create({
      data: {
        description: m.description,
        evidence: m.evidence,
        topicId: conversation.topicId,
      },
    });
  }

  await db.agentAction.create({
    data: {
      conversationId: conversation.id,
      toolName: "generatePersonalizedNotes",
      summary: `Generated note "${generated.title}"${
        generated.misconceptions.length > 0
          ? ` and recorded ${generated.misconceptions.length} misconception(s)`
          : ""
      }`,
    },
  });

  return note;
}
