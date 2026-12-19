import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseChatGPTExport, readExportZip } from "@/lib/importer";
import { chatJSON } from "@/lib/llm";
import { classificationSchema } from "@/lib/schemas";

const CHUNK_SIZE = 12;
const DEFAULT_LIMIT = 40;

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    const limit = Number(form.get("limit")) || DEFAULT_LIMIT;

    let parsed;
    try {
      const raw = file.name.toLowerCase().endsWith(".zip")
        ? await readExportZip(await file.arrayBuffer())
        : JSON.parse(await file.text());
      parsed = parseChatGPTExport(raw);
    } catch (e) {
      return NextResponse.json(
        { error: `Could not parse file: ${e instanceof Error ? e.message : "invalid JSON"}` },
        { status: 400 }
      );
    }

    const conversations = parsed.slice(0, limit);
    if (conversations.length === 0) {
      return NextResponse.json({ error: "No conversations found in the export" }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;
    const touchedCourses = new Set<string>();

    for (let i = 0; i < conversations.length; i += CHUNK_SIZE) {
      const chunk = conversations.slice(i, i + CHUNK_SIZE);

      const digest = chunk
        .map((c, idx) => {
          const firstUser = c.messages.find((m) => m.role === "user")?.content.slice(0, 400) ?? "";
          return `[${idx}] title: ${c.title}\nfirst user message: ${firstUser}`;
        })
        .join("\n---\n");

      const classified = await chatJSON(
        [
          {
            role: "system",
            content: `You organize a computer engineering (CENG) student's AI chat history into courses and topics.
For each conversation decide:
- academic: true if it is about studying/learning a university subject (programming, math, engineering courses, exam prep). false for personal, entertainment, or unrelated chats.
- courseCode: a plausible course code if identifiable (e.g. "CENG211"), otherwise null.
- courseName: a short course name (e.g. "Object-Oriented Programming", "Data Structures", "Operating Systems"). Group related conversations under the SAME course name. null if not academic.
- topic: the specific topic discussed (e.g. "Polymorphism", "Linked Lists"). null if not academic.
- summary: one sentence describing what the student was trying to learn or do.
Respond with ONLY a JSON array, one object per conversation, each with fields: index, academic, courseCode, courseName, topic, summary. No markdown.`,
          },
          { role: "user", content: digest },
        ],
        (raw) => classificationSchema.parse(raw),
        { maxTokens: 3000 }
      );

      for (const result of classified) {
        const conv = chunk[result.index];
        if (!conv) continue;
        if (!result.academic || !result.courseName) {
          skipped++;
          continue;
        }

        let course = await db.course.findFirst({
          where: { name: { equals: result.courseName } },
        });
        if (!course) {
          course = await db.course.create({
            data: { name: result.courseName, code: result.courseCode },
          });
        }
        touchedCourses.add(course.name);

        let topic = null;
        if (result.topic) {
          topic = await db.topic.findFirst({
            where: { courseId: course.id, title: { equals: result.topic } },
          });
          if (!topic) {
            topic = await db.topic.create({ data: { courseId: course.id, title: result.topic } });
          }
        }

        const created = await db.conversation.create({
          data: {
            title: conv.title,
            source: "IMPORTED",
            summary: result.summary,
            courseId: course.id,
            topicId: topic?.id,
            originalDate: conv.createdAt,
            messages: {
              create: conv.messages.map((m, idx) => ({
                role: m.role,
                content: m.content,
                index: idx,
              })),
            },
          },
        });
        imported++;

        await db.agentAction.create({
          data: {
            conversationId: created.id,
            toolName: "classifyConversation",
            summary: `Classified "${conv.title.slice(0, 60)}" → ${course.name}${
              topic ? ` / ${topic.title}` : ""
            }`,
          },
        });
      }
    }

    await db.agentAction.create({
      data: {
        toolName: "importChatHistory",
        summary: `Imported ${imported} conversations into ${touchedCourses.size} courses (${skipped} non-academic skipped)`,
      },
    });

    return NextResponse.json({
      imported,
      skipped,
      courses: Array.from(touchedCourses),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Import failed" },
      { status: 500 }
    );
  }
}
