import { Client } from "@notionhq/client";
import { db } from "@/lib/db";

export function notionConfigured() {
  return Boolean(process.env.NOTION_TOKEN && process.env.NOTION_PARENT_PAGE_ID);
}

type Block = Record<string, unknown>;

// Minimal markdown → Notion blocks converter (headings, bullets, code fences, paragraphs)
function markdownToBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.split("\n");
  let i = 0;
  const text = (content: string) => [{ type: "text", text: { content: content.slice(0, 1900) } }];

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
      i++; // closing fence
      blocks.push({
        type: "code",
        code: {
          rich_text: text(code.join("\n")),
          language: normalizeLanguage(lang),
        },
      });
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "heading_3", heading_3: { rich_text: text(line.slice(4)) } });
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "heading_2", heading_2: { rich_text: text(line.slice(3)) } });
    } else if (line.startsWith("# ")) {
      blocks.push({ type: "heading_1", heading_1: { rich_text: text(line.slice(2)) } });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      blocks.push({
        type: "bulleted_list_item",
        bulleted_list_item: { rich_text: text(line.slice(2).replace(/\*\*/g, "")) },
      });
    } else if (line.trim()) {
      blocks.push({ type: "paragraph", paragraph: { rich_text: text(line.replace(/\*\*/g, "")) } });
    }
    i++;
  }
  return blocks.slice(0, 95); // Notion append limit is 100 blocks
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

export async function syncNoteToNotion(noteId: string) {
  if (!notionConfigured()) {
    throw new Error("Notion is not configured (set NOTION_TOKEN and NOTION_PARENT_PAGE_ID)");
  }
  const note = await db.note.findUnique({
    where: { id: noteId },
    include: { course: true, topic: true },
  });
  if (!note) throw new Error("Note not found");

  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  const parentId = process.env.NOTION_PARENT_PAGE_ID!;
  const pageTitle = `${note.course ? `[${note.course.code ?? note.course.name}] ` : ""}${note.title}`;
  const blocks = markdownToBlocks(note.markdown);

  let pageId = note.notionPageId;

  if (pageId) {
    // Update existing page: rename, clear old blocks, append new ones
    await notion.pages.update({ page_id: pageId, properties: { title: { title: [{ text: { content: pageTitle } }] } } });
    const children = await notion.blocks.children.list({ block_id: pageId, page_size: 100 });
    for (const child of children.results) {
      await notion.blocks.delete({ block_id: child.id });
    }
    await notion.blocks.children.append({ block_id: pageId, children: blocks as never });
  } else {
    const page = await notion.pages.create({
      parent: { page_id: parentId },
      properties: { title: { title: [{ text: { content: pageTitle } }] } },
      children: blocks as never,
    });
    pageId = page.id;
  }

  const updated = await db.note.update({
    where: { id: note.id },
    data: { notionPageId: pageId, syncedAt: new Date() },
  });

  await db.agentAction.create({
    data: {
      conversationId: note.conversationId,
      toolName: "syncNotesToNotion",
      summary: `Synced "${note.title}" to Notion${note.notionPageId ? " (updated existing page)" : ""}`,
    },
  });

  return updated;
}
