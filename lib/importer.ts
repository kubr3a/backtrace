export type ParsedMessage = { role: "user" | "assistant"; content: string };
export type ParsedConversation = {
  title: string;
  createdAt: Date | null;
  messages: ParsedMessage[];
};

import JSZip from "jszip";

// Reads conversations.json (or conversations-000.json shards) out of a ChatGPT export ZIP.
export async function readExportZip(buffer: ArrayBuffer): Promise<unknown[]> {
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter(
    (f) => !f.dir && /(^|[\\/])conversations(-\d+)?\.json$/i.test(f.name)
  );
  if (entries.length === 0) {
    throw new Error("No conversations.json found in this ZIP. Is it a ChatGPT data export?");
  }
  const all: unknown[] = [];
  for (const entry of entries) {
    const json = JSON.parse(await entry.async("string"));
    if (Array.isArray(json)) all.push(...json);
  }
  return all;
}

const MAX_MESSAGES_PER_CONVERSATION = 40;
const MAX_CHARS_PER_MESSAGE = 8000;

// Parses the official ChatGPT data export format (conversations.json):
// an array of conversations, each with a `mapping` of message nodes.
export function parseChatGPTExport(json: unknown): ParsedConversation[] {
  if (!Array.isArray(json)) {
    throw new Error("Expected conversations.json to contain an array of conversations");
  }

  const out: ParsedConversation[] = [];
  for (const conv of json) {
    if (!conv || typeof conv !== "object") continue;
    const c = conv as Record<string, unknown>;
    const mapping = c.mapping;
    if (!mapping || typeof mapping !== "object") continue;

    const nodes = Object.values(mapping as Record<string, unknown>)
      .map((n) => (n && typeof n === "object" ? (n as Record<string, unknown>) : null))
      .filter(Boolean) as Record<string, unknown>[];

    const messages: { time: number; role: "user" | "assistant"; content: string }[] = [];
    for (const node of nodes) {
      const msg = node.message as Record<string, unknown> | undefined;
      if (!msg) continue;
      const author = msg.author as Record<string, unknown> | undefined;
      const role = author?.role;
      if (role !== "user" && role !== "assistant") continue;
      const content = msg.content as Record<string, unknown> | undefined;
      if (content?.content_type !== "text") continue;
      const parts = Array.isArray(content.parts) ? content.parts : [];
      const text = parts.filter((p) => typeof p === "string").join("\n").trim();
      if (!text) continue;
      messages.push({
        time: typeof msg.create_time === "number" ? msg.create_time : 0,
        role,
        content: text.slice(0, MAX_CHARS_PER_MESSAGE),
      });
    }
    if (messages.length === 0) continue;
    messages.sort((a, b) => a.time - b.time);

    out.push({
      title: typeof c.title === "string" && c.title.trim() ? c.title.trim() : "Untitled conversation",
      createdAt: typeof c.create_time === "number" ? new Date(c.create_time * 1000) : null,
      messages: messages
        .slice(0, MAX_MESSAGES_PER_CONVERSATION)
        .map(({ role, content }) => ({ role, content })),
    });
  }

  // Most recent conversations first
  out.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  return out;
}
