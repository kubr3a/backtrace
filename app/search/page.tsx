"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Sparkles, Loader2 } from "lucide-react";

type Result = {
  conversationId: string;
  title: string;
  course: string | null;
  topic: string | null;
  snippet: string;
  date: string;
};

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"keyword" | "smart">("keyword");
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(searchMode = mode) {
    if (!q.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&mode=${searchMode}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      setResults(data.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Search your learning history</h1>
        <p className="text-ink-soft mt-1">
          Find that explanation from weeks ago — by keyword, or by describing what you remember.
        </p>
      </header>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder={
              mode === "keyword"
                ? "e.g. polymorphism, dangling pointer, O(n log n)…"
                : "e.g. the chat where pointers were explained with a hotel room analogy…"
            }
            className="w-full rounded-lg border border-line bg-surface pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <button
          onClick={() => run()}
          disabled={busy || !q.trim()}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy ? <Loader2 className="animate-spin" size={16} /> : "Search"}
        </button>
      </div>

      <div className="flex gap-2 text-sm">
        <ModeButton active={mode === "keyword"} onClick={() => setMode("keyword")}>
          Keyword
        </ModeButton>
        <ModeButton active={mode === "smart"} onClick={() => setMode("smart")}>
          <Sparkles size={13} className="inline mr-1" />
          Smart search (AI)
        </ModeButton>
      </div>

      {error && <div className="text-sm text-warning">{error}</div>}

      {results !== null && (
        <div className="space-y-3">
          <div className="text-sm text-ink-soft">
            {results.length === 0 ? "No matches found." : `${results.length} matching conversations`}
          </div>
          {results.map((r) => (
            <Link
              key={r.conversationId}
              href={`/conversations/${r.conversationId}`}
              className="block rounded-xl border border-line bg-surface p-4 hover:border-accent/40 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="font-medium text-sm">{r.title}</div>
                <div className="text-xs text-ink-soft shrink-0">
                  {new Date(r.date).toLocaleDateString()}
                </div>
              </div>
              <div className="flex gap-2 mt-1.5">
                {r.course && <Badge>{r.course}</Badge>}
                {r.topic && <Badge>{r.topic}</Badge>}
              </div>
              {r.snippet && <p className="text-sm text-ink-soft mt-2">{r.snippet}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 border transition-colors ${
        active
          ? "border-accent bg-accent-soft text-accent font-medium"
          : "border-line bg-surface text-ink-soft hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs rounded-md bg-accent-soft text-accent px-1.5 py-0.5">{children}</span>
  );
}
