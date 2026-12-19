import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const bodySchema = z.object({
  title: z.string().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  courseId: z.string().nullable(),
  kind: z.enum(["EXAM", "ASSIGNMENT"]).default("EXAM"),
});

export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());
    const exam = await db.exam.create({
      data: {
        title: body.title,
        date: new Date(`${body.date}T09:00:00`),
        courseId: body.courseId,
        kind: body.kind,
      },
    });
    return NextResponse.json({ id: exam.id });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not create exam" },
      { status: 400 }
    );
  }
}
