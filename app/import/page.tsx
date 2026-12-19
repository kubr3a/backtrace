"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export default function ImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [limit, setLimit] = useState(40);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; courses: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleImport() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("limit", String(limit));
    try {
      const res = await fetch("/api/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setResult(data);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Import your ChatGPT history</h1>
        <p className="text-ink-soft mt-1">
          Backtrace organizes your learning conversations into courses and topics, makes them
          searchable, and turns them into structured study notes.
        </p>
      </header>

      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <ol className="text-sm text-ink-soft list-decimal list-inside space-y-1">
          <li>In ChatGPT: Settings → Data controls → Export data</li>
          <li>Download the ZIP from the email, extract it</li>
          <li>
            Upload <code className="bg-accent-soft px-1 rounded text-accent">conversations.json</code> below
          </li>
        </ol>

        <label className="block">
          <div className="border-2 border-dashed border-line rounded-xl p-8 text-center cursor-pointer hover:border-accent/50 transition-colors">
            <Upload className="mx-auto text-accent" size={24} />
            <div className="mt-2 text-sm font-medium">
              {file ? file.name : "Choose conversations.json"}
            </div>
            <div className="text-xs text-ink-soft mt-1">JSON export from ChatGPT</div>
          </div>
          <input
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="flex items-center gap-3 text-sm">
          <span className="text-ink-soft">Analyze most recent</span>
          <input
            type="number"
            min={1}
            max={200}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="w-20 rounded-lg border border-line px-2 py-1.5 bg-paper"
          />
          <span className="text-ink-soft">conversations</span>
        </div>

        <button
          onClick={handleImport}
          disabled={!file || busy}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin" size={15} /> The agent is classifying your
              conversations…
            </>
          ) : (
            "Import and organize"
          )}
        </button>
      </div>

      {result && (
        <div className="rounded-xl border border-line bg-success-soft p-5 text-sm">
          <div className="flex items-center gap-2 font-medium text-success">
            <CheckCircle2 size={16} /> Imported {result.imported} conversations
            {result.skipped > 0 && ` (${result.skipped} non-academic skipped)`}
          </div>
          {result.courses.length > 0 && (
            <div className="mt-2 text-ink">
              Organized into: <span className="font-medium">{result.courses.join(", ")}</span>
            </div>
          )}
          <a href="/courses" className="inline-block mt-3 text-accent font-medium hover:underline">
            View your courses →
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
