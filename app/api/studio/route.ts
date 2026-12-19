import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { runAgent } from "@/lib/agent";

const bodySchema = z.object({
  conversationId: z.string().nullable(),
  mode: z.enum(["TEACH_ME", "TEACH_BACK", "SOLVE"]),
  courseId: z.string().nullable(),
  topicId: z.string().nullable(),
  topicTitle: z.string().min(1),
  message: z.string().min(1).max(8000),
});

export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());

    let conversationId = body.conversationId;
    if (!conversationId) {
      const created = await db.conversation.create({
        data: {
          title: `${
            { TEACH_BACK: "Teach Back", TEACH_ME: "Listen", SOLVE: "Solve" }[body.mode]
          }: ${body.topicTitle}`,
          source: "SESSION",
          mode: body.mode,
          courseId: body.courseId,
          topicId: body.topicId,
        },
      });
      conversationId = created.id;
    }

    const count = await db.message.count({ where: { conversationId } });
    await db.message.create({
      data: { conversationId, role: "user", content: body.message, index: count },
    });

    const course = body.courseId
      ? await db.course.findUnique({ where: { id: body.courseId } })
      : null;

    const result = await runAgent({
      conversationId,
      mode: body.mode,
      courseName: course?.name ?? "General",
      topicTitle: body.topicTitle,
      courseId: body.courseId,
    });

    await db.message.create({
      data: { conversationId, role: "assistant", content: result.reply, index: count + 1 },
    });

    return NextResponse.json({
      conversationId,
      reply: result.reply,
      actions: result.actions,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Agent failed" },
      { status: 500 }
    );
  }
}
