"use client";

import { useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import {
  Loader2,
  Send,
  Activity,
  ChevronDown,
  ChevronRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

type Course = { id: string; name: string; topics: { id: string; title: string }[] };
type ChatMsg = { role: "user" | "assistant"; content: string };
type Action = { toolName: string; summary: string };

type Mode = "TEACH_ME" | "TEACH_BACK" | "SOLVE";

const MODES: Record<
  Mode,
  { label: string; cat: string; title: string; blurb: string; placeholder: (t: string) => string }
> = {
  TEACH_ME: {
    label: "Listen",
    cat: "/cats/listen.jpg",
    title: "Listen mode",
    blurb:
      "I'm all ears and ready to explain. Pick a topic and ask anything. I'll use your own learning history when it helps.",
    placeholder: (t) => `Ask about ${t}…`,
  },
  TEACH_BACK: {
    label: "Teach",
    cat: "/cats/teach.jpg",
    title: "Teach mode",
    blurb:
      "You're the teacher now, I'm your curious student. Explain the topic in your own words and I'll ask the tricky questions.",
    placeholder: (t) => `Explain ${t} in your own words…`,
  },
  SOLVE: {
    label: "Solve",
    cat: "/cats/solve.jpg",
    title: "Solve mode",
    blurb:
      "Let's work through it together. I'll give you one exercise at a time and hint instead of spoiling the answer.",
    placeholder: (t) => `Your answer or next step on ${t}…`,
  },
};

export function StudioClient({ courses }: { courses: Course[] }) {
  const [mode, setMode] = useState<Mode>("TEACH_BACK");
  const [courseId, setCourseId] = useState<string | null>(courses[0]?.id ?? null);
  const course = courses.find((c) => c.id === courseId) ?? null;
  const [topicId, setTopicId] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [panelOpen, setPanelOpen] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const topicTitle =
    course?.topics.find((t) => t.id === topicId)?.title || customTopic.trim();

  async function send() {
    const text = input.trim();
    if (!text || !topicTitle || busy) return;
    setBusy(true);
    setError(null);
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          mode,
          courseId,
          topicId,
          topicTitle,
          message: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Agent failed");
      setConversationId(data.conversationId);
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
      setActions((a) => [...a, ...data.actions]);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function endSession() {
    if (!conversationId || noteBusy) return;
    setNoteBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Note generation failed");
      setNoteId(data.noteId);
      setActions((a) => [
        ...a,
        { toolName: "generatePersonalizedNotes", summary: "Generated personalized session notes" },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Note generation failed");
    } finally {
      setNoteBusy(false);
    }
  }

  const started = messages.length > 0;

  return (
    <div className="flex gap-6 h-[calc(100vh-4rem)]">
      <div className="flex-1 flex flex-col min-w-0">
        <header className="pb-4 border-b border-line">
          <h1 className="text-xl font-semibold tracking-tight">Learning Studio</h1>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <div className="flex gap-2">
              {(["TEACH_ME", "TEACH_BACK", "SOLVE"] as const).map((m) => (
                <button
                  key={m}
                  disabled={started}
                  onClick={() => setMode(m)}
                  className={`flex items-center gap-2 rounded-full border pl-1 pr-3.5 py-1 text-sm transition-colors disabled:opacity-60 ${
                    mode === m
                      ? "bg-accent text-white border-accent font-semibold"
                      : "bg-surface text-ink-soft border-line hover:bg-accent-soft/60"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={MODES[m].cat} alt="" className="h-7 w-7 rounded-full object-cover" />
                  {MODES[m].label}
                </button>
              ))}
            </div>
            <select
              disabled={started}
              value={courseId ?? ""}
              onChange={(e) => {
                setCourseId(e.target.value || null);
                setTopicId(null);
              }}
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm disabled:opacity-60"
            >
              <option value="">No course (general)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              disabled={started || !course}
              value={topicId ?? ""}
              onChange={(e) => setTopicId(e.target.value || null)}
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm disabled:opacity-60"
            >
              <option value="">Custom topic…</option>
              {course?.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            {!topicId && (
              <input
                disabled={started}
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Topic, e.g. Polymorphism"
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm w-44 disabled:opacity-60"
              />
            )}
            {started && !noteId && (
              <button
                onClick={endSession}
                disabled={noteBusy}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:bg-accent-soft/40 disabled:opacity-60"
              >
                {noteBusy ? <Loader2 className="animate-spin" size={13} /> : <Sparkles size={13} />}
                End session → Smart Note
              </button>
            )}
            {noteId && (
              <a
                href={`/notes/${noteId}`}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-success-soft text-success px-3 py-1.5 text-sm font-medium"
              >
                <CheckCircle2 size={13} /> View session note
              </a>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {!started && (
            <div className="cozy-card p-5 text-sm text-ink-soft max-w-xl flex items-center gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={MODES[mode].cat}
                alt=""
                className="h-36 w-36 shrink-0 rounded-3xl object-cover border-4 border-accent-soft"
              />
              <div>
                <div className="font-bold text-ink text-base mb-1">{MODES[mode].title}</div>
                {MODES[mode].blurb}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex items-start gap-2.5 max-w-2xl ${m.role === "user" ? "ml-auto" : ""}`}
            >
              {m.role === "assistant" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={MODES[mode].cat}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover border-2 border-accent-soft"
                />
              )}
              <div
                className={`rounded-2xl p-4 text-sm ${
                  m.role === "user"
                    ? "bg-accent-soft text-ink"
                    : "bg-surface border border-line shadow-sm"
                }`}
              >
                {m.role === "assistant" ? <Markdown content={m.content} /> : <span className="whitespace-pre-wrap">{m.content}</span>}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              <Loader2 className="animate-spin" size={14} /> Hmm, thinking…
            </div>
          )}
          {error && <div className="text-sm text-warning">{error}</div>}
          <div ref={bottomRef} />
        </div>

        <div className="pt-3 border-t border-line flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder={
              topicTitle ? MODES[mode].placeholder(topicTitle) : "Pick or type a topic first…"
            }
            className="flex-1 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm resize-none focus:outline-none focus:border-accent"
          />
          <button
            onClick={send}
            disabled={busy || !input.trim() || !topicTitle}
            className="rounded-lg bg-accent px-4 text-white hover:opacity-90 disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      <aside className="w-72 shrink-0 hidden lg:block">
        <button
          onClick={() => setPanelOpen((o) => !o)}
          className="flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink w-full"
        >
          {panelOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Activity size={14} className="text-accent" /> Agent Activity
        </button>
        {panelOpen && (
          <div className="mt-3 space-y-2">
            {actions.length === 0 ? (
              <p className="text-xs text-ink-soft">
                Real application actions taken by the agent will appear here.
              </p>
            ) : (
              actions.map((a, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
                >
                  <div className="font-medium text-accent">{a.toolName}</div>
                  <div className="text-ink-soft mt-0.5">{a.summary}</div>
                </div>
              ))
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
