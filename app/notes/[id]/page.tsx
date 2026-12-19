import { db } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { SyncNoteButton } from "@/components/sync-note-button";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const note = await db.note.findUnique({
    where: { id },
    include: { course: true, topic: true },
  });
  if (!note) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{note.title}</h1>
          <div className="text-xs text-ink-soft mt-1.5">
            {note.course?.name}
            {note.topic ? ` · ${note.topic.title}` : ""}
            {note.conversationId && (
              <>
                {" · "}
                <Link
                  href={`/conversations/${note.conversationId}`}
                  className="text-accent hover:underline"
                >
                  source conversation
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <a
            href={`/api/notes/${note.id}/export`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm hover:bg-accent-soft/40"
          >
            <Download size={14} /> .md
          </a>
          <SyncNoteButton noteId={note.id} synced={Boolean(note.syncedAt)} />
        </div>
      </header>

      <article className="rounded-xl border border-line bg-surface p-6">
        <Markdown content={note.markdown} />
      </article>
    </div>
  );
}
