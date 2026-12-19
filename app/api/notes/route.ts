import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateNoteForConversation } from "@/lib/notes";

const bodySchema = z.object({ conversationId: z.string() });

export async function POST(req: NextRequest) {
  try {
    const { conversationId } = bodySchema.parse(await req.json());
    const note = await generateNoteForConversation(conversationId);
    return NextResponse.json({ noteId: note.id });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to generate note" },
      { status: 500 }
    );
  }
}
