"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

type ChatResult = { imported: number; skipped: number; courses: string[] };
type SyllabusResult = {
  courseName: string;
  topicsAdded: number;
  events: { title: string; date: string; kind: string; added: boolean }[];
};

const SYLLABUS_EXT = ["pdf", "png", "jpg", "jpeg", "webp", "gif"];
const CHAT_EXT = ["zip", "json"];

function detect(file: File | null): "chats" | "syllabus" | "unknown" | null {
  if (!file) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (CHAT_EXT.includes(ext)) return "chats";
  if (SYLLABUS_EXT.includes(ext)) return "syllabus";
  return "unknown";
}

export default function ImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [limit, setLimit] = useState(40);
  const [busy, setBusy] = useState(false);
  const [chatResult, setChatResult] = useState<ChatResult | null>(null);
  const [syllabusResult, setSyllabusResult] = useState<SyllabusResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const kind = detect(file);

  async function handleImport() {
    if (!file || kind === "unknown") return;
    setBusy(true);
    setError(null);
    setChatResult(null);
    setSyllabusResult(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      if (kind === "chats") {
        fd.append("limit", String(limit));
        const res = await fetch("/api/import", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Import failed");
        setChatResult(data);
      } else {
        const res = await fetch("/api/syllabus", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Syllabus import failed");
        setSyllabusResult(data);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  const added = syllabusResult?.events.filter((e) => e.added) ?? [];

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Import</h1>
      </header>

      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <label className="block">
          <div className="border-2 border-dashed border-line rounded-xl p-8 text-center cursor-pointer hover:border-accent/50 transition-colors">
            <Upload className="mx-auto text-accent" size={24} />
            <div className="mt-2 text-sm font-medium">
              {file ? file.name : "Choose a file"}
            </div>
            <div className="text-xs text-ink-soft mt-1">
              ChatGPT export (.zip, .json) or syllabus (.pdf, image)
            </div>
          </div>
          <input
            type="file"
            accept=".zip,.json,.pdf,.png,.jpg,.jpeg,.webp,.gif,application/zip,application/json,application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setChatResult(null);
              setSyllabusResult(null);
              setError(null);
            }}
          />
        </label>

        {kind === "chats" && (
          <div className="text-sm text-ink-soft">
            <span className="font-semibold text-plum">ChatGPT export</span> detected.
            <div className="flex items-center gap-3 mt-2">
              <span>Analyze most recent</span>
              <input
                type="number"
                min={1}
                max={200}
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-20 rounded-lg border border-line px-2 py-1.5 bg-paper text-ink"
              />
              <span>conversations</span>
            </div>
          </div>
        )}
        {kind === "syllabus" && (
          <div className="text-sm text-ink-soft">
            <span className="font-semibold text-plum">Syllabus</span> detected. Dates go to your
            Exam Calendar.
          </div>
        )}
        {kind === "unknown" && (
          <div className="text-sm text-warning">
            Unsupported file type. Use .zip/.json (ChatGPT export) or .pdf/image (syllabus).
          </div>
        )}

        <button
          onClick={handleImport}
          disabled={!file || busy || kind === "unknown"}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin" size={15} />{" "}
              {kind === "syllabus" ? "Reading your syllabus…" : "Organizing your chats…"}
            </>
          ) : kind === "syllabus" ? (
            "Read syllabus and add dates"
          ) : (
            "Import and organize"
          )}
        </button>
      </div>

      {chatResult && (
        <div className="rounded-xl border border-line bg-success-soft p-5 text-sm">
          <div className="flex items-center gap-2 font-medium text-success">
            <CheckCircle2 size={16} /> Imported {chatResult.imported} conversations
            {chatResult.skipped > 0 && ` (${chatResult.skipped} non-academic skipped)`}
          </div>
          {chatResult.courses.length > 0 && (
            <div className="mt-2 text-ink">
              Organized into: <span className="font-medium">{chatResult.courses.join(", ")}</span>
            </div>
          )}
          <a href="/courses" className="inline-block mt-3 text-accent font-medium hover:underline">
            View your courses →
          </a>
        </div>
      )}

      {syllabusResult && (
        <div className="rounded-xl border border-line bg-success-soft p-5 text-sm">
          <div className="flex items-center gap-2 font-medium text-success">
            <CheckCircle2 size={16} /> {syllabusResult.courseName}: {added.length} date
            {added.length === 1 ? "" : "s"} added
            {syllabusResult.topicsAdded > 0 && `, ${syllabusResult.topicsAdded} topics`}
          </div>
          {syllabusResult.events.length > 0 && (
            <ul className="mt-3 space-y-1 text-ink">
              {syllabusResult.events.map((e, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>
                    {e.title}
                    {e.kind === "ASSIGNMENT" ? " · Assignment" : ""}
                    {!e.added ? " (already in calendar)" : ""}
                  </span>
                  <span className="text-ink-soft shrink-0">{e.date}</span>
                </li>
              ))}
            </ul>
          )}
          <a href="/exams" className="inline-block mt-3 text-accent font-medium hover:underline">
            Check your Exam Calendar →
          </a>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-line bg-warning-soft p-5 text-sm flex items-center gap-2 text-warning">
          <AlertCircle size={16} /> {error}
        </div>
      )}
    </div>
  );
}
