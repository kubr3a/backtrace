"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { daysLabel, daysUntil, ALERT_WITHIN_DAYS } from "@/lib/exams";

type ExamItem = { id: string; title: string; date: string; courseName: string | null; kind: string };

export function ExamManager({
  exams,
  courses,
}: {
  exams: ExamItem[];
  courses: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [kind, setKind] = useState<"EXAM" | "ASSIGNMENT">("EXAM");
  const [removing, setRemoving] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<ExamItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (!title.trim() || !date || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), date, courseId: courseId || null, kind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add exam");
      setAdded((a) => [...a, data as ExamItem]);
      setTitle("");
      setDate("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add exam");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (removing.has(id)) return;
    setRemoving((s) => new Set(s).add(id));
    setError(null);
    try {
      const res = await fetch(`/api/exams/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete");
      router.refresh();
    } catch {
      setRemoving((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
      setError("Could not delete. Try again.");
    }
  }

  const visible = [...exams, ...added.filter((a) => !exams.some((e) => e.id === a.id))]
    .filter((e) => !removing.has(e.id))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div className="cozy-card p-5 flex flex-wrap items-end gap-3">
        <label className="text-xs text-ink-soft flex flex-col gap-1">
          Exam
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. CENG211 Midterm"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm w-56 text-ink"
          />
        </label>
        <label className="text-xs text-ink-soft flex flex-col gap-1">
          Course
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink"
          >
            <option value="">No course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-soft flex flex-col gap-1">
          Type
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as "EXAM" | "ASSIGNMENT")}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink"
          >
            <option value="EXAM">Exam</option>
            <option value="ASSIGNMENT">Assignment</option>
          </select>
        </label>
        <label className="text-xs text-ink-soft flex flex-col gap-1">
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink"
          />
        </label>
        <button
          onClick={add}
          disabled={busy || !title.trim() || !date}
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? <Loader2 className="animate-spin" size={14} /> : <Plus size={14} />} Add
        </button>
        {error && <div className="text-sm text-warning w-full">{error}</div>}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-ink-soft">Nothing in your calendar yet.</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((e) => {
            const n = daysUntil(e.date);
            const near = e.kind === "EXAM" && n >= 0 && n <= ALERT_WITHIN_DAYS;
            return (
              <li
                key={e.id}
                className={`cozy-card px-5 py-3 flex items-center gap-4 ${
                  near ? "border-warning/60 bg-warning-soft/60" : n < 0 ? "opacity-60" : ""
                }`}
              >
                <div className="w-16 text-center">
                  <div className="text-xl font-bold text-accent leading-none">
                    {new Date(e.date).getDate()}
                  </div>
                  <div className="text-xs text-ink-soft uppercase mt-1">
                    {new Date(e.date).toLocaleDateString("en-GB", { month: "short" })}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-ink truncate">{e.title}</div>
                  <div className="text-xs text-ink-soft">
                    {e.courseName ?? "No course"}
                    {e.kind === "ASSIGNMENT" ? " · Assignment" : ""}
                  </div>
                </div>
                <div className={`text-sm font-medium ${near ? "text-warning" : "text-ink-soft"}`}>
                  {daysLabel(n)}
                </div>
                <button
                  onClick={() => remove(e.id)}
                  aria-label="Delete exam"
                  className="text-ink-soft hover:text-warning"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
