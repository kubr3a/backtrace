import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const bodySchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(1).max(120),
});

export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());
    const existing = await db.topic.findFirst({
      where: { courseId: body.courseId, title: body.title },
    });
    const topic =
      existing ?? (await db.topic.create({ data: { courseId: body.courseId, title: body.title } }));
    return NextResponse.json({ id: topic.id, title: topic.title });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not add topic" },
      { status: 400 }
    );
  }
}
