import { z } from "zod";
import { db } from "@/lib/db";
import { chatFileJSON, type FileInput } from "@/lib/llm";

const syllabusSchema = z.object({
  courseCode: z.string().nullable().optional(),
  courseName: z.string(),
  topics: z.array(z.string()).default([]),
  events: z
    .array(
      z.object({
        title: z.string(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        kind: z.enum(["EXAM", "ASSIGNMENT"]),
      })
    )
    .default([]),
});

export type SyllabusResult = {
  courseId: string;
  courseName: string;
  topicsAdded: number;
  events: { title: string; date: string; kind: string; added: boolean }[];
};

export const SYLLABUS_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export async function importSyllabus(file: FileInput): Promise<SyllabusResult> {
  const today = new Date().toISOString().slice(0, 10);
  const parsed = await chatFileJSON(
    `You read university course syllabi (PDF or photo) and extract structured data. Be accurate: only include what is actually written in the document. Never invent dates.`,
    `Today's date is ${today}. Extract from this syllabus:
- courseCode: e.g. "CENG301" or null
- courseName: short course name (empty string if this document is NOT a course syllabus/schedule)
- topics: the main weekly/lecture topics as short titles (max 20)
- events: every dated item: exams, midterms, finals, quizzes, assignments, homeworks, projects, labs, presentations. Each has title (include what it is, e.g. "Midterm 1", "HW2 due"), date as YYYY-MM-DD, and kind: "EXAM" for exams/midterms/finals/quizzes, "ASSIGNMENT" for homework/projects/labs/presentations. If a date has no year, choose the year so that it falls in the academic term closest to today. Skip items without a clear date.
Respond with ONLY JSON: {"courseCode": ..., "courseName": "...", "topics": [...], "events": [{"title": "...", "date": "YYYY-MM-DD", "kind": "EXAM"}]}`,
    file,
    (raw) => syllabusSchema.parse(raw),
    { maxTokens: 3500 }
  );

  if (!parsed.courseName.trim()) {
    throw new Error("This file doesn't look like a course syllabus.");
  }

  const code = parsed.courseCode?.trim() || null;
  let course = code ? await db.course.findFirst({ where: { code } }) : null;
  if (!course) {
    course = await db.course.findFirst({ where: { name: parsed.courseName.trim() } });
  }
  if (!course) {
    course = await db.course.create({ data: { name: parsed.courseName.trim(), code } });
  } else if (!course.code && code) {
    course = await db.course.update({ where: { id: course.id }, data: { code } });
  }

  let topicsAdded = 0;
  for (const title of parsed.topics.slice(0, 30)) {
    const t = title.trim();
    if (!t) continue;
    const exists = await db.topic.findFirst({ where: { courseId: course.id, title: t } });
    if (!exists) {
      await db.topic.create({ data: { courseId: course.id, title: t } });
      topicsAdded++;
    }
  }

  const events: SyllabusResult["events"] = [];
  for (const ev of parsed.events.slice(0, 60)) {
    const date = new Date(`${ev.date}T09:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const dayStart = new Date(`${ev.date}T00:00:00`);
    const dayEnd = new Date(`${ev.date}T23:59:59`);
    const dup = await db.exam.findFirst({
      where: { courseId: course.id, title: ev.title, date: { gte: dayStart, lte: dayEnd } },
    });
    if (!dup) {
      await db.exam.create({
        data: { title: ev.title, date, courseId: course.id, kind: ev.kind },
      });
    }
    events.push({ title: ev.title, date: ev.date, kind: ev.kind, added: !dup });
  }

  await db.agentAction.create({
    data: {
      toolName: "importSyllabus",
      summary: `Read syllabus for "${course.name}": ${topicsAdded} topics, ${
        events.filter((e) => e.added).length
      } calendar dates added`,
    },
  });

  return { courseId: course.id, courseName: course.name, topicsAdded, events };
}
