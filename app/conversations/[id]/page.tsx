import { db } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GenerateNoteButton } from "@/components/generate-note-button";
import { NotebookPen } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const conversation = await db.conversation.findUnique({
    where: { id },
    include: {
      course: true,
      topic: true,
      messages: { orderBy: { index: "asc" } },
      notes: true,
    },
  });
  if (!conversation) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{conversation.title}</h1>
          <div className="flex gap-2 mt-2 text-xs">
            {conversation.course && (
              <Link
                href={`/courses/${conversation.course.id}`}
                className="rounded-md bg-accent-soft text-accent px-2 py-0.5 hover:underline"
              >
                {conversation.course.name}
              </Link>
            )}
            {conversation.topic && (
              <span className="rounded-md bg-accent-soft text-accent px-2 py-0.5">
                {conversation.topic.title}
              </span>
            )}
            <span className="text-ink-soft py-0.5">
              {(conversation.originalDate ?? conversation.createdAt).toLocaleDateString()} ·{" "}
              {conversation.source === "IMPORTED" ? "Imported from ChatGPT" : "Backtrace session"}
            </span>
          </div>
        </div>
        {conversation.notes.length === 0 ? (
          <GenerateNoteButton conversationId={conversation.id} />
        ) : (
          <Link
            href={`/notes/${conversation.notes[0].id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium hover:bg-accent-soft/40 shrink-0"
          >
            <NotebookPen size={14} className="text-accent" /> View Smart Note
          </Link>
        )}
      </header>

      <div className="space-y-3">
        {conversation.messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl p-4 text-sm whitespace-pre-wrap leading-relaxed ${
              m.role === "user"
                ? "bg-accent-soft/60 ml-8"
                : "bg-surface border border-line mr-8"
            }`}
          >
            <div className="text-xs font-medium text-ink-soft mb-1.5">
              {m.role === "user" ? "You" : "Assistant"}
            </div>
            {m.content}
          </div>
        ))}
      </div>
    </div>
  );
}
