import { db } from "@/lib/db";
import Link from "next/link";
import { NotebookPen, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function NotesPage() {
  const notes = await db.note.findMany({
    include: { course: true, topic: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">My Notes</h1>
        <p className="text-ink-soft mt-1">
          AI-structured study notes generated from your learning conversations.
        </p>
      </header>

      {notes.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center">
          <NotebookPen className="mx-auto text-ink-soft" size={28} />
          <p className="mt-3 text-sm text-ink-soft">
            No notes yet. Open a conversation and click “Generate Smart Note”.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => (
            <Link
              key={n.id}
              href={`/notes/${n.id}`}
              className="block rounded-xl border border-line bg-surface p-4 hover:border-accent/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="font-medium text-sm">{n.title}</div>
                {n.syncedAt ? (
                  <span className="inline-flex items-center gap-1 text-xs text-success">
                    <CheckCircle2 size={13} /> Synced to Notion
                  </span>
                ) : (
                  <span className="text-xs text-ink-soft">Not synced</span>
                )}
              </div>
              <div className="text-xs text-ink-soft mt-1.5">
                {n.course?.name}
                {n.topic ? ` · ${n.topic.title}` : ""} ·{" "}
                {n.createdAt.toLocaleDateString()}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
