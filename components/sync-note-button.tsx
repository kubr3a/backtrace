"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, CheckCircle2 } from "lucide-react";

export function SyncNoteButton({ noteId, synced }: { noteId: string; synced: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(synced);
  const [error, setError] = useState<string | null>(null);

  async function sync() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/notes/${noteId}/sync`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      setDone(true);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-right">
      <button
        onClick={sync}
        disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-60 ${
          done
            ? "border border-line bg-success-soft text-success"
            : "bg-accent text-white hover:opacity-90"
        }`}
      >
        {busy ? (
          <Loader2 className="animate-spin" size={14} />
        ) : done ? (
          <CheckCircle2 size={14} />
        ) : (
          <RefreshCw size={14} />
        )}
        {busy ? "Syncing…" : done ? "Re-sync to Notion" : "Sync to Notion"}
      </button>
      {error && <div className="text-xs text-warning mt-1 max-w-56">{error}</div>}
    </div>
  );
}
