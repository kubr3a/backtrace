import { Client } from "@notionhq/client";
import { db } from "@/lib/db";

export function notionConfigured() {
  return Boolean(process.env.NOTION_TOKEN && process.env.NOTION_PARENT_PAGE_ID);
}

export function notionUrl(pageId: string) {
  return `https://www.notion.so/${pageId.replace(/-/g, "")}`;
}

type Block = Record<string, unknown>;
type RichText = Record<string, unknown>;

const MODE_META: Record<string, { label: string; cat: string; emoji: string }> = {
  LISTEN: { label: "Listen", cat: "Listen cat", emoji: "👂" },
  TEACH: { label: "Teach", cat: "Teach cat", emoji: "🎤" },
  SOLVE: { label: "Solve", cat: "Solve cat", emoji: "🤓" },
};

// Inline **bold** and `code`, split into <=1900 char pieces (Notion limits 2000 per text item)
function richText(input: string): RichText[] {
  const out: RichText[] = [];
  for (const part of input.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
    if (!part) continue;
    let content = part;
    let annotations: Record<string, boolean> | undefined;
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      content = part.slice(2, -2);
      annotations = { bold: true };
    } else if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      content = part.slice(1, -1);
      annotations = { code: true };
    }
    for (let i = 0; i < content.length; i += 1900) {
      out.push({
        type: "text",
        text: { content: content.slice(i, i + 1900) },
        ...(annotations ? { annotations } : {}),
      });
    }
  }
  return out.length ? out.slice(0, 100) : [{ type: "text", text: { content: " " } }];
}

function plainText(input: string): RichText[] {
  const out: RichText[] = [];
  for (let i = 0; i < input.length; i += 1900) {
    out.push({ type: "text", text: { content: input.slice(i, i + 1900) } });
  }
  return out.length ? out.slice(0, 100) : [{ type: "text", text: { content: " " } }];
}

const notionLanguages = new Set([
  "java", "javascript", "typescript", "python", "c", "c++", "c#", "sql", "bash", "json", "html", "css", "go", "rust", "kotlin", "swift",
]);
function normalizeLanguage(lang: string) {
  const l = lang.toLowerCase();
  if (l === "cpp") return "c++";
  if (l === "js") return "javascript";
  if (l === "ts") return "typescript";
  return notionLanguages.has(l) ? l : "plain text";
}

// Markdown -> Notion blocks (headings, lists, quotes, code fences, paragraphs)
function markdownToBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("```")) {
      const lang = line.slice(3).trim() || "plain text";
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({
        type: "code",
        code: { rich_text: plainText(code.join("\n")), language: normalizeLanguage(lang) },
      });
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "heading_3", heading_3: { rich_text: richText(line.slice(4)) } });
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "heading_2", heading_2: { rich_text: richText(line.slice(3)) } });
    } else if (line.startsWith("# ")) {
      blocks.push({ type: "heading_2", heading_2: { rich_text: richText(line.slice(2)) } });
    } else if (/^\s*[-*] /.test(line)) {
      blocks.push({
        type: "bulleted_list_item",
        bulleted_list_item: { rich_text: richText(line.replace(/^\s*[-*] /, "")) },
      });
    } else if (/^\s*\d+[.)] /.test(line)) {
      blocks.push({
        type: "numbered_list_item",
        numbered_list_item: { rich_text: richText(line.replace(/^\s*\d+[.)] /, "")) },
      });
    } else if (line.startsWith("> ")) {
      blocks.push({ type: "quote", quote: { rich_text: richText(line.slice(2)) } });
    } else if (/^---+$/.test(line.trim())) {
      blocks.push({ type: "divider", divider: {} });
    } else if (line.trim()) {
      blocks.push({ type: "paragraph", paragraph: { rich_text: richText(line) } });
    }
    i++;
  }
  return blocks;
}

function heading(text: string): Block {
  return { type: "heading_1", heading_1: { rich_text: plainText(text) } };
}

function chatCallout(role: "user" | "assistant", mode: string | null, content: string): Block {
  const meta = mode ? MODE_META[mode] : undefined;
  const isUser = role === "user";
  const label = isUser ? "You" : meta?.cat ?? "stack404 AI";
  const body = content.startsWith("[FEEDBACK REQUEST]")
    ? "I'm done explaining — please give me feedback."
    : content;
  return {
    type: "callout",
    callout: {
      rich_text: [
        { type: "text", text: { content: label }, annotations: { bold: true } },
      ],
      icon: { type: "emoji", emoji: isUser ? "🙋" : meta?.emoji ?? "🐱" },
      color: isUser ? "gray_background" : "purple_background",
      children: markdownToBlocks(body).slice(0, 90),
    },
  };
}

async function appendInBatches(notion: Client, blockId: string, blocks: Block[]) {
  for (let i = 0; i < blocks.length; i += 40) {
    await notion.blocks.children.append({
      block_id: blockId,
      children: blocks.slice(i, i + 40) as never,
    });
  }
}

async function ensureCoursePage(
  notion: Client,
  parentId: string,
  course: { id: string; name: string; code: string | null; notionPageId: string | null }
) {
  if (course.notionPageId) {
    try {
      const page = await notion.pages.retrieve({ page_id: course.notionPageId });
      if (!("archived" in page && page.archived)) return course.notionPageId;
    } catch {
      /* deleted or no access — create a new one below */
    }
  }
  const page = await notion.pages.create({
    parent: { page_id: parentId },
    icon: { type: "emoji", emoji: "📚" },
    properties: {
      title: { title: [{ text: { content: `${course.code ? `${course.code} · ` : ""}${course.name}` } }] },
    },
    children: [
      {
        type: "callout",
        callout: {
          rich_text: plainText("Study sessions for this course, saved by stack404."),
          icon: { type: "emoji", emoji: "🐱" },
          color: "purple_background",
        },
      },
    ] as never,
  });
  await db.course.update({ where: { id: course.id }, data: { notionPageId: page.id } });
  return page.id;
}

export async function syncNoteToNotion(noteId: string) {
  if (!notionConfigured()) {
    throw new Error("Notion is not configured (set NOTION_TOKEN and NOTION_PARENT_PAGE_ID)");
  }
  const note = await db.note.findUnique({
    where: { id: noteId },
    include: { course: true, topic: true },
  });
  if (!note) throw new Error("Note not found");

  const conversation = note.conversationId
    ? await db.conversation.findUnique({
        where: { id: note.conversationId },
        include: { messages: { orderBy: { index: "asc" } } },
      })
    : null;
  const actions = note.conversationId
    ? await db.agentAction.findMany({
        where: { conversationId: note.conversationId },
        orderBy: { createdAt: "asc" },
      })
    : [];

  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  const parentId = process.env.NOTION_PARENT_PAGE_ID!;
  const mode = conversation?.mode ?? null;
  const meta = mode ? MODE_META[mode] : undefined;
  const date = (conversation?.createdAt ?? note.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });

  const pageTitle = `${note.title} · ${meta ? `${meta.label} session` : "Imported chat"} · ${date}`;

  const noteMarkdown = note.markdown.replace(/^# .*\n?/, "");
  const blocks: Block[] = [
    {
      type: "callout",
      callout: {
        rich_text: plainText(
          [
            meta ? `${meta.label} session` : "Imported chat",
            note.course?.name,
            note.topic?.title,
            date,
          ]
            .filter(Boolean)
            .join(" · ")
        ),
        icon: { type: "emoji", emoji: meta?.emoji ?? "💬" },
        color: "purple_background",
      },
    },
    heading("📝 Smart Note"),
    ...markdownToBlocks(noteMarkdown),
  ];

  if (actions.length > 0) {
    blocks.push(heading("🤖 What the agent did"));
    for (const a of actions) {
      blocks.push({
        type: "bulleted_list_item",
        bulleted_list_item: {
          rich_text: [
            { type: "text", text: { content: `${a.toolName}: ` }, annotations: { bold: true } },
            ...plainText(a.summary),
          ],
        },
      });
    }
  }

  if (conversation && conversation.messages.length > 0) {
    blocks.push({ type: "divider", divider: {} }, heading("💬 Chat"));
    for (const m of conversation.messages) {
      blocks.push(chatCallout(m.role === "user" ? "user" : "assistant", mode, m.content));
    }
  }

  if (note.notionPageId) {
    try {
      await notion.pages.update({ page_id: note.notionPageId, archived: true });
    } catch {
      /* old page already gone */
    }
  }

  const parent = note.course
    ? await ensureCoursePage(notion, parentId, note.course)
    : parentId;

  const page = await notion.pages.create({
    parent: { page_id: parent },
    icon: { type: "emoji", emoji: (meta?.emoji ?? "📝") as never },
    properties: { title: { title: [{ text: { content: pageTitle.slice(0, 190) } }] } },
    children: blocks.slice(0, 40) as never,
  });
  await appendInBatches(notion, page.id, blocks.slice(40));

  const updated = await db.note.update({
    where: { id: note.id },
    data: { notionPageId: page.id, syncedAt: new Date() },
  });

  await db.agentAction.create({
    data: {
      conversationId: note.conversationId,
      toolName: "syncNotesToNotion",
      summary: `Saved "${note.title}" with the full chat to Notion${
        note.course ? ` under "${note.course.name}"` : ""
      }`,
    },
  });

  return { ...updated, url: notionUrl(page.id) };
}
