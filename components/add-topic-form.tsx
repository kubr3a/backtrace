"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export function AddTopicForm({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!title.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, title: title.trim() }),
      });
      if (!res.ok) throw new Error("Could not add topic");
      setTitle("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add topic");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cozy-card p-4 flex flex-wrap items-end gap-3">
      <label className="text-xs text-ink-soft flex flex-col gap-1">
        New topic
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="e.g. Binary Search Trees"
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm w-64 text-ink"
        />
      </label>
      <button
        onClick={add}
        disabled={busy || !title.trim()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />} Add topic
      </button>
      {error && <div className="text-sm text-warning w-full">{error}</div>}
    </div>
  );
}
