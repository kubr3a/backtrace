import { db } from "@/lib/db";
import Link from "next/link";
import { BookOpen } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const courses = await db.course.findMany({
    include: { _count: { select: { topics: true, conversations: true, notes: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">My Courses</h1>
        <p className="text-ink-soft mt-1">
          Automatically organized from your learning conversations.
        </p>
      </header>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center">
          <BookOpen className="mx-auto text-ink-soft" size={28} />
          <p className="mt-3 text-sm text-ink-soft">
            No courses yet.{" "}
            <Link href="/import" className="text-accent font-medium hover:underline">
              Import your chat history
            </Link>{" "}
            to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {courses.map((c) => (
            <Link
              key={c.id}
              href={`/courses/${c.id}`}
              className="rounded-xl border border-line bg-surface p-5 hover:border-accent/40 transition-colors"
            >
              {c.code && <div className="text-xs font-medium text-accent">{c.code}</div>}
              <div className="font-medium mt-0.5">{c.name}</div>
              <div className="text-sm text-ink-soft mt-2">
                {c._count.topics} topics · {c._count.conversations} conversations ·{" "}
                {c._count.notes} notes
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
