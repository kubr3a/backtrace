import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { chatJSON } from "@/lib/llm";
import { smartSearchSchema } from "@/lib/schemas";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  const mode = req.nextUrl.searchParams.get("mode") ?? "keyword";
  if (!q) return NextResponse.json({ results: [] });

  try {
    if (mode === "smart") {
      const candidates = await db.conversation.findMany({
        include: { course: true, topic: true },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
      if (candidates.length === 0) return NextResponse.json({ results: [] });

      const digest = candidates
        .map(
          (c) =>
            `id: ${c.id} | title: ${c.title} | course: ${c.course?.name ?? "-"} | topic: ${
              c.topic?.title ?? "-"
            } | summary: ${c.summary ?? "-"}`
        )
        .join("\n");

      const picked = await chatJSON(
        [
          {
            role: "system",
            content: `A student is searching their past learning conversations. Given their query and a list of conversations, return the ids of the conversations most likely to contain what they are looking for (max 8, best first). The query may be in Turkish or English and may be vague ("the chat where dangling pointers were explained with a car example"). For each match give a one-sentence reason in the same language as the query.
Respond ONLY with JSON: {"results":[{"conversationId":"...","reason":"..."}]}`,
          },
          { role: "user", content: `Query: ${q}\n\nConversations:\n${digest}` },
        ],
        (raw) => smartSearchSchema.parse(raw),
        { maxTokens: 1500 }
      );

      const byId = new Map(candidates.map((c) => [c.id, c]));
      const results = picked.results
        .filter((r) => byId.has(r.conversationId))
        .map((r) => {
          const c = byId.get(r.conversationId)!;
          return {
            conversationId: c.id,
            title: c.title,
            course: c.course?.name ?? null,
            topic: c.topic?.title ?? null,
            snippet: r.reason,
            date: c.originalDate ?? c.createdAt,
          };
        });

      await db.agentAction.create({
        data: {
          toolName: "smartSearch",
          summary: `Searched history for "${q.slice(0, 60)}" → ${results.length} matches`,
        },
      });

      return NextResponse.json({ results });
    }

    // keyword mode
    const messages = await db.message.findMany({
      where: { content: { contains: q } },
      include: { conversation: { include: { course: true, topic: true } } },
      take: 100,
    });
    const titleHits = await db.conversation.findMany({
      where: { title: { contains: q } },
      include: { course: true, topic: true },
      take: 20,
    });

    const seen = new Map<
      string,
      { conversationId: string; title: string; course: string | null; topic: string | null; snippet: string; date: Date }
    >();
    for (const c of titleHits) {
      seen.set(c.id, {
        conversationId: c.id,
        title: c.title,
        course: c.course?.name ?? null,
        topic: c.topic?.title ?? null,
        snippet: c.summary ?? "",
        date: c.originalDate ?? c.createdAt,
      });
    }
    for (const m of messages) {
      if (seen.has(m.conversationId)) continue;
      const i = m.content.toLowerCase().indexOf(q.toLowerCase());
      const start = Math.max(0, i - 60);
      seen.set(m.conversationId, {
        conversationId: m.conversationId,
        title: m.conversation.title,
        course: m.conversation.course?.name ?? null,
        topic: m.conversation.topic?.title ?? null,
        snippet: "…" + m.content.slice(start, start + 180).replace(/\s+/g, " ") + "…",
        date: m.conversation.originalDate ?? m.conversation.createdAt,
      });
    }

    return NextResponse.json({ results: Array.from(seen.values()).slice(0, 20) });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Search failed" },
      { status: 500 }
    );
  }
}
