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
  MessageSquareHeart,
  Save,
  RotateCcw,
} from "lucide-react";

type Course = { id: string; name: string; topics: { id: string; title: string }[] };
type ChatMsg = { role: "user" | "assistant"; content: string; mode?: "LISTEN" | "TEACH" | "SOLVE" };
type Action = { toolName: string; summary: string };

type Mode = "LISTEN" | "TEACH" | "SOLVE";

type Thread = {
  conversationId: string | null;
  messages: ChatMsg[];
  noteId: string | null;
  notionSaved: boolean;
  feedbackAsked: boolean;
};

const EMPTY_THREAD: Thread = {
  conversationId: null,
  messages: [],
  noteId: null,
  notionSaved: false,
  feedbackAsked: false,
};

const FEEDBACK_REQUEST =
  "[FEEDBACK REQUEST] I'm done explaining. Please give me your feedback now.";

const MODES: Record<
  Mode,
  { label: string; cat: string; title: string; blurb: string; placeholder: (t: string) => string }
> = {
  LISTEN: {
    label: "Listen",
    cat: "/cats/listen.jpg",
    title: "Listen mode",
    blurb:
      "You explain, I listen. Press the feedback button when you're done.",
    placeholder: (t) => `Explain ${t} in your own words…`,
  },
  TEACH: {
    label: "Teach",
    cat: "/cats/teach.jpg",
    title: "Teach mode",
    blurb:
      "I teach you step by step, then you explain it back.",
    placeholder: (t) => `Teach me ${t}… (press Tab)`,
  },
  SOLVE: {
    label: "Solve",
    cat: "/cats/solve.jpg",
    title: "Solve mode",
    blurb:
      "Hand me a task and I'll solve it step by step.",
    placeholder: (t) => `Paste the task you want me to solve for ${t}…`,
  },
};

export function StudioClient({ courses }: { courses: Course[] }) {
  const [mode, setMode] = useState<Mode>("LISTEN");
  const [courseId, setCourseId] = useState<string | null>(courses[0]?.id ?? null);
  const course = courses.find((c) => c.id === courseId) ?? null;
  const [topicId, setTopicId] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [threads, setThreads] = useState<Record<Mode, Thread>>({
    LISTEN: EMPTY_THREAD,
    TEACH: EMPTY_THREAD,
    SOLVE: EMPTY_THREAD,
  });
  const { conversationId, messages, noteId, notionSaved, feedbackAsked } = threads[mode];
  const locked = Object.values(threads).some((t) => t.messages.length > 0);
  const hasUnsaved = Object.values(threads).some((t) => t.messages.length > 0 && !t.notionSaved);

  function newChat() {
    if (hasUnsaved && !window.confirm("Start a new chat? Chats not saved to Notion will be cleared.")) {
      return;
    }
    setThreads({ LISTEN: EMPTY_THREAD, TEACH: EMPTY_THREAD, SOLVE: EMPTY_THREAD });
    setTopicId(null);
    setCustomTopic("");
    setActions([]);
    setInput("");
    setError(null);
  }
  function patch(m: Mode, fn: (t: Thread) => Thread) {
    setThreads((all) => ({ ...all, [m]: fn(all[m]) }));
  }
  const [actions, setActions] = useState<Action[]>([]);
  const [panelOpen, setPanelOpen] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [notionBusy, setNotionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const topicTitle =
    course?.topics.find((t) => t.id === topicId)?.title || customTopic.trim();

  async function send(override?: string) {
    const text = (override ?? input).trim();
    if (!text || !topicTitle || busy) return;
    const m = mode;
    setBusy(true);
    setError(null);
    if (!override) setInput("");
    patch(m, (t) => ({ ...t, messages: [...t.messages, { role: "user", content: text }] }));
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
      patch(m, (t) => ({
        ...t,
        conversationId: data.conversationId,
        messages: [...t.messages, { role: "assistant", content: data.reply, mode: m }],
      }));
      setActions((a) => [...a, ...data.actions]);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function ensureNote(m: Mode): Promise<string> {
    const current = threads[m];
    if (current.noteId) return current.noteId;
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: current.conversationId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Note generation failed");
    patch(m, (t) => ({ ...t, noteId: data.noteId }));
    setActions((a) => [
      ...a,
      { toolName: "generatePersonalizedNotes", summary: "Generated personalized session notes" },
    ]);
    return data.noteId;
  }

  async function makeNote() {
    if (!conversationId || noteBusy) return;
    setNoteBusy(true);
    setError(null);
    try {
      await ensureNote(mode);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Note generation failed");
    } finally {
      setNoteBusy(false);
    }
  }

  async function saveToNotion() {
    if (!conversationId || notionBusy) return;
    setNotionBusy(true);
    setError(null);
    try {
      const m = mode;
      const id = await ensureNote(m);
      const sync = await fetch(`/api/notes/${id}/sync`, { method: "POST" });
      const syncData = await sync.json();
      if (!sync.ok) throw new Error(syncData.error ?? "Notion sync failed");
      patch(m, (t) => ({ ...t, notionSaved: true }));
      setActions((a) => [
        ...a,
        { toolName: "syncNotesToNotion", summary: "Saved the note and full chat to Notion" },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notion sync failed");
    } finally {
      setNotionBusy(false);
    }
  }

  const started = messages.length > 0;
  const selectCls =
    "rounded-xl border border-line bg-surface px-2.5 py-1.5 text-sm disabled:opacity-60";

  return (
    <div className="studio-bg rounded-3xl p-5 flex gap-5 h-[calc(100vh-8.6rem)] min-h-[30rem]">
      <div className="flex-1 flex flex-col min-w-0">
        <header className="pb-3">
          <div className="flex items-center gap-3 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={MODES[mode].cat}
              alt=""
              className="h-12 w-12 rounded-full object-cover border-[3px] border-frame shadow-sm"
            />
            <div>
              <div className="font-extrabold text-plum text-lg leading-none">
                {MODES[mode].title}
              </div>
              <div className="text-xs text-ink-soft mt-1">
                {started ? topicTitle : "Choose a cat, course and topic"}
              </div>
            </div>
            {locked && (
              <button
                onClick={newChat}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-plum hover:bg-accent-soft/60 disabled:opacity-60"
              >
                <RotateCcw size={13} /> New chat
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              disabled={locked}
              value={courseId ?? ""}
              onChange={(e) => {
                setCourseId(e.target.value || null);
                setTopicId(null);
              }}
              className={selectCls}
            >
              <option value="">No course (general)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              disabled={locked || !course}
              value={topicId ?? ""}
              onChange={(e) => setTopicId(e.target.value || null)}
              className={selectCls}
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
                disabled={locked}
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Topic, e.g. Polymorphism"
                className={`${selectCls} w-44`}
              />
            )}

            {started && mode === "LISTEN" && !feedbackAsked && (
              <button
                onClick={() => {
                  patch(mode, (t) => ({ ...t, feedbackAsked: true }));
                  send(FEEDBACK_REQUEST);
                }}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-accent text-white px-3 py-1.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
              >
                <MessageSquareHeart size={13} /> I'm done — give me feedback
              </button>
            )}
            {started && (
              <div className="ml-auto flex gap-2">
                {noteId ? (
                  <a
                    href={`/notes/${noteId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-success-soft text-success px-3 py-1.5 text-sm font-semibold"
                  >
                    <CheckCircle2 size={13} /> View note
                  </a>
                ) : (
                  <button
                    onClick={makeNote}
                    disabled={noteBusy || notionBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-plum hover:bg-accent-soft/60 disabled:opacity-60"
                  >
                    {noteBusy ? <Loader2 className="animate-spin" size={13} /> : <Sparkles size={13} />}
                    {noteBusy ? "Writing…" : "Smart Note"}
                  </button>
                )}
                <button
                  onClick={saveToNotion}
                  disabled={notionBusy || noteBusy || notionSaved}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold disabled:opacity-70 ${
                    notionSaved
                      ? "bg-success-soft text-success"
                      : "bg-accent text-white hover:opacity-90"
                  }`}
                >
                  {notionBusy ? (
                    <Loader2 className="animate-spin" size={13} />
                  ) : notionSaved ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <Save size={13} />
                  )}
                  {notionBusy ? "Saving…" : notionSaved ? "Saved to Notion" : "Save to Notion"}
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto py-3 space-y-3">
          {!started && (
            <div className="cozy-card p-5 text-sm text-ink-soft max-w-xl">
              {MODES[mode].blurb}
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
                  src={MODES[m.mode ?? mode].cat}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover border-2 border-frame shadow-sm"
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
            <div className="flex items-center gap-2 text-sm font-semibold text-plum">
              <Loader2 className="animate-spin" size={14} /> Hmm, thinking…
            </div>
          )}
          {error && (
            <div className="text-sm text-warning bg-warning-soft rounded-xl px-3 py-2">{error}</div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="pt-3 flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab" && mode === "TEACH" && !input.trim() && topicTitle) {
                e.preventDefault();
                setInput(`Teach me ${topicTitle}.`);
                return;
              }
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder={
              topicTitle ? MODES[mode].placeholder(topicTitle) : "Pick or type a topic first…"
            }
            className="flex-1 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm resize-none focus:outline-none focus:border-accent"
          />
          <button
            onClick={() => send()}
            disabled={busy || !input.trim() || !topicTitle}
            className="rounded-2xl bg-accent px-4 text-white hover:opacity-90 disabled:opacity-50"
          >
            <Send size={16} />
          </button>
        </div>
      </div>

      <aside className="w-48 shrink-0 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="flex flex-col gap-2.5">
          {(["TEACH", "LISTEN", "SOLVE"] as const).map((m) => {
            const selected = mode === m;
            return (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="flex flex-col items-center gap-1 transition-all disabled:opacity-40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={MODES[m].cat}
                  alt={MODES[m].label}
                  className={`h-[clamp(4.5rem,15vh,9rem)] w-[clamp(4.5rem,15vh,9rem)] rounded-2xl border-4 object-cover bg-white transition-all ${
                    selected
                      ? "border-frame shadow-lg"
                      : "border-frame opacity-80 hover:opacity-100"
                  }`}
                />
                <span
                  className={`text-sm font-bold ${selected ? "text-accent" : "text-plum"}`}
                >
                  {MODES[m].label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden xl:block cozy-card p-3 flex-1 min-h-0 overflow-y-auto">
          <button
            onClick={() => setPanelOpen((o) => !o)}
            className="flex items-center gap-2 text-sm font-bold text-plum w-full"
          >
            {panelOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <Activity size={14} className="text-accent" /> Agent Activity
          </button>
          {panelOpen && (
            <div className="mt-2 space-y-2">
              {actions.length === 0 ? (
                <p className="text-xs text-ink-soft">
                  Real application actions taken by the agent will appear here.
                </p>
              ) : (
                actions.map((a, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
                  >
                    <div className="font-semibold text-accent">{a.toolName}</div>
                    <div className="text-ink-soft mt-0.5">{a.summary}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
