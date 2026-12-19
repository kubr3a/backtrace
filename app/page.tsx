import { db } from "@/lib/db";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  MessageSquare,
  NotebookPen,
  AlertTriangle,
  CalendarDays,
} from "lucide-react";
import { daysLabel, daysUntil } from "@/lib/exams";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [courseCount, conversationCount, noteCount, misconceptions, exams] = await Promise.all([
    db.course.count(),
    db.conversation.count(),
    db.note.count(),
    db.misconception.findMany({ where: { status: "OPEN" }, take: 3, include: { topic: true } }),
    db.exam.findMany({
      where: { date: { gte: today } },
      orderBy: { date: "asc" },
      take: 3,
      include: { course: true },
    }),
  ]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{greeting} 👋</h1>
        <p className="text-ink-soft mt-1">
          {conversationCount === 0
            ? "Import your chats or start a session."
            : `${conversationCount} chats · ${courseCount} courses`}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-4">
        <Stat icon={BookOpen} label="Courses" value={courseCount} href="/courses" />
        <Stat icon={MessageSquare} label="Conversations" value={conversationCount} href="/search" />
        <Stat icon={NotebookPen} label="Smart Notes" value={noteCount} href="/notes" />
      </div>

      <section className="cozy-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2 text-accent">
            <CalendarDays size={15} /> Upcoming exams
          </h2>
          <Link href="/exams" className="text-xs text-ink-soft hover:text-ink">
            Manage
          </Link>
        </div>
        {exams.length === 0 ? (
          <p className="text-sm text-ink-soft mt-2">No exams added yet.</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {exams.map((e) => (
              <li key={e.id} className="text-sm flex justify-between gap-3">
                <span className="text-ink">
                  {e.title}
                  {e.course ? <span className="text-ink-soft"> · {e.course.name}</span> : null}
                </span>
                <span className="text-ink-soft shrink-0">{daysLabel(daysUntil(e.date))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {misconceptions.length > 0 && (
        <section className="rounded-xl border border-line bg-warning-soft/60 p-5">
          <h2 className="text-sm font-medium flex items-center gap-2 text-warning">
            <AlertTriangle size={15} /> Needs your attention
          </h2>
          <ul className="mt-3 space-y-2">
            {misconceptions.map((m) => (
              <li key={m.id} className="text-sm text-ink line-clamp-1">
                {m.topic ? <span className="font-medium">{m.topic.title}: </span> : null}
                {m.description}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex gap-3">
        <Link
          href="/import"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Import your ChatGPT history <ArrowRight size={15} />
        </Link>
        <Link
          href="/studio"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium hover:bg-accent-soft/40"
        >
          Start a learning session
        </Link>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-xl border border-line bg-surface p-5 hover:border-accent/40 transition-colors"
    >
      <Icon size={18} className="text-accent" />
      <div className="mt-3 text-2xl font-semibold">{value}</div>
      <div className="text-sm text-ink-soft">{label}</div>
    </Link>
  );
}
