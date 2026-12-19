import { db } from "@/lib/db";
import { ExamManager } from "@/components/exam-manager";

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const [exams, courses] = await Promise.all([
    db.exam.findMany({ orderBy: { date: "asc" }, include: { course: true } }),
    db.course.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Exam calendar</h1>
      </header>
      <ExamManager
        exams={exams.map((e) => ({
          id: e.id,
          title: e.title,
          date: e.date.toISOString(),
          courseName: e.course?.name ?? null,
          kind: e.kind,
        }))}
        courses={courses.map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
