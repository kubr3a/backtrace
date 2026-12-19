"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export function AddCourseForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), code: code.trim() || null }),
      });
      if (!res.ok) throw new Error("Could not add course");
      setName("");
      setCode("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add course");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cozy-card p-4 flex flex-wrap items-end gap-3">
      <label className="text-xs text-ink-soft flex flex-col gap-1">
        Course name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Embedded Systems"
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm w-56 text-ink"
        />
      </label>
      <label className="text-xs text-ink-soft flex flex-col gap-1">
        Code (optional)
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="CENG301"
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm w-28 text-ink"
        />
      </label>
      <button
        onClick={add}
        disabled={busy || !name.trim()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />} Add course
      </button>
      {error && <div className="text-sm text-warning w-full">{error}</div>}
    </div>
  );
}
