import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  code: z.string().trim().max(20).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());
    const existing = await db.course.findFirst({ where: { name: body.name } });
    const course =
      existing ??
      (await db.course.create({ data: { name: body.name, code: body.code || null } }));
    return NextResponse.json({ id: course.id, name: course.name, code: course.code, topics: [] });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not add course" },
      { status: 400 }
    );
  }
}
