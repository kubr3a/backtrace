// Quick config check: validates LLM and Notion credentials before the demo.
// Run with: npx tsx scripts/smoke.ts

import { readFileSync } from "fs";

// minimal .env loader (no extra dependency)
try {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
} catch {
  /* no .env file */
}

async function main() {
  const { ANTHROPIC_API_KEY, LLM_MODEL, NOTION_TOKEN, NOTION_PARENT_PAGE_ID } = process.env;

  // LLM
  if (!ANTHROPIC_API_KEY) {
    console.log("✗ LLM: not configured (ANTHROPIC_API_KEY missing)");
  } else {
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: LLM_MODEL || "claude-haiku-5-5",
          messages: [{ role: "user", content: "Reply with exactly: OK" }],
          max_tokens: 5,
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text;
      console.log(res.ok && text ? `✓ LLM: responded ("${String(text).trim()}")` : `✗ LLM: HTTP ${res.status} — ${JSON.stringify(data).slice(0, 300)}`);
    } catch (e) {
      console.log(`✗ LLM: ${e instanceof Error ? e.message : e}`);
    }
  }

  // Notion
  if (!NOTION_TOKEN) {
    console.log("✗ Notion: NOTION_TOKEN missing");
  } else {
    try {
      const res = await fetch("https://api.notion.com/v1/users/me", {
        headers: { Authorization: `Bearer ${NOTION_TOKEN}`, "Notion-Version": "2022-06-28" },
      });
      const data = await res.json();
      console.log(res.ok ? `✓ Notion token: valid (bot: ${data.name ?? data.id})` : `✗ Notion token: HTTP ${res.status} — ${data.message ?? ""}`);
    } catch (e) {
      console.log(`✗ Notion: ${e instanceof Error ? e.message : e}`);
    }

    if (!NOTION_PARENT_PAGE_ID) {
      // Find pages the integration was invited to
      try {
        const res = await fetch("https://api.notion.com/v1/search", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${NOTION_TOKEN}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ filter: { property: "object", value: "page" }, page_size: 5 }),
        });
        const data = await res.json();
        const pages = (data.results ?? []).map((p: { id: string; url?: string }) => `${p.id}  ${p.url ?? ""}`);
        console.log(
          pages.length
            ? `ℹ Accessible pages (use one as NOTION_PARENT_PAGE_ID):\n  ${pages.join("\n  ")}`
            : "✗ Notion: integration has access to NO pages — open a Notion page → ⋯ → Connections → add your integration"
        );
      } catch (e) {
        console.log(`✗ Notion search: ${e instanceof Error ? e.message : e}`);
      }
    } else {
      console.log(`✓ Notion parent page configured: ${NOTION_PARENT_PAGE_ID}`);
    }
  }
}

main();
