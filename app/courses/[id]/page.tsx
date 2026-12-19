import { db } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare, NotebookPen } from "lucide-react";
import { AddTopicForm } from "@/components/add-topic-form";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const course = await db.course.findUnique({
    where: { id },
    include: {
      topics: { include: { conversations: true, misconceptions: { where: { status: "OPEN" } } } },
      conversations: { where: { topicId: null }, orderBy: { originalDate: "desc" } },
      notes: true,
    },
  });
  if (!course) notFound();

  return (
    <div className="space-y-6">
      <header>
        {course.code && <div className="text-sm font-medium text-accent">{course.code}</div>}
        <h1 className="text-2xl font-semibold tracking-tight">{course.name}</h1>
      </header>

      <AddTopicForm courseId={course.id} />

      <div className="space-y-4">
        {course.topics.length === 0 && (
          <p className="text-sm text-ink-soft">No topics yet.</p>
        )}
        {course.topics.map((t) => (
          <section key={t.id} className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-medium">{t.title}</h2>
              {t.misconceptions.length > 0 && (
                <span className="text-xs rounded-md bg-warning-soft text-warning px-2 py-0.5">
                  {t.misconceptions.length} open misconception
                  {t.misconceptions.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
            <ul className="mt-3 space-y-1.5">
              {t.conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/conversations/${c.id}`}
                    className="flex items-center gap-2 text-sm text-ink-soft hover:text-accent"
                  >
                    <MessageSquare size={13} />
                    {c.title}
                    <span className="text-xs">
                      {(c.originalDate ?? c.createdAt).toLocaleDateString()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {course.conversations.length > 0 && (
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-medium">Other conversations</h2>
            <ul className="mt-3 space-y-1.5">
              {course.conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/conversations/${c.id}`}
                    className="flex items-center gap-2 text-sm text-ink-soft hover:text-accent"
                  >
                    <MessageSquare size={13} />
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {course.notes.length > 0 && (
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-medium flex items-center gap-2">
              <NotebookPen size={15} className="text-accent" /> Smart Notes
            </h2>
            <ul className="mt-3 space-y-1.5">
              {course.notes.map((n) => (
                <li key={n.id}>
                  <Link href={`/notes/${n.id}`} className="text-sm text-accent hover:underline">
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
