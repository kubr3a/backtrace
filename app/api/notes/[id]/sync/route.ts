import { NextRequest, NextResponse } from "next/server";
import { syncNoteToNotion, notionConfigured } from "@/lib/notion";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!notionConfigured()) {
    return NextResponse.json(
      { error: "Notion is not connected. Set NOTION_TOKEN and NOTION_PARENT_PAGE_ID in .env, then restart." },
      { status: 400 }
    );
  }
  try {
    const note = await syncNoteToNotion(id);
    return NextResponse.json({
      syncedAt: note.syncedAt,
      notionPageId: note.notionPageId,
      url: note.url,
      summary: "Saved the note and full chat to Notion",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Notion sync failed" },
      { status: 500 }
    );
  }
}
