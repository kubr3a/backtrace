# Backtrace

**Learn. Explain. Give Back.**

An AI-powered academic companion for computer engineering students. Backtrace organizes your
scattered AI learning conversations into courses, makes them searchable, turns them into
structured study notes synced to Notion, and lets you prove your understanding by teaching
the AI back.

> "Every student deserves the opportunity to learn, and every learning experience can support
> another student."

## The problem

CENG students learn half their coursework through ChatGPT conversations — but that knowledge is
unsearchable, unorganized, and effectively lost before exams. Backtrace fixes that.

## Features

- **Import** — Upload your official ChatGPT data export (`conversations.json`). The agent
  classifies each conversation into courses and topics automatically.
- **Search History** — Keyword search plus AI smart search ("the chat where pointers were
  explained with a hotel analogy").
- **Smart Notes** — One click turns any conversation into a structured, exam-ready note
  (concept, definitions, code examples, *your* misconceptions, review questions).
- **Notion sync** — Notes sync to your Notion workspace via the official API. Updates existing
  pages instead of duplicating. Falls back to in-app notes + Markdown export when not configured.
- **Learning Studio** — Listen (you explain, the agent listens and gives Feynman-style feedback at the end), Teach (the agent teaches you, grounded in your own history, then asks you to explain it back in Listen) and Solve (the agent completes your tasks).
  Misconceptions detected while you explain are logged and added to your study plan.
- **Agent Activity panel** — shows only real, persisted application actions taken by the agent.
- **Give Back** — a social-impact membership model funding student meal credits
  (clearly labeled demo data; no real payments or orders).

## Agentic architecture

A single orchestrating agent with validated tools (no fake chatbot):

- The LLM runs a **bounded structured decision loop**: it returns JSON actions
  (`search_history`, `log_misconception`, `add_study_plan_item`, `respond`) validated with Zod.
- The **application** executes tools, enforces state transitions, and persists every action as
  an `AgentAction` record — the Activity panel displays only real completed actions.
- The agent cannot approve financial assistance, spend money, or place orders.
- All AI output is generated dynamically at runtime; nothing is hardcoded.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · Prisma + SQLite · Zod ·
Official Notion API · OpenAI-compatible sponsor LLM endpoint · Lucide icons

## Setup

```bash
npm install
npx prisma db push
npm run dev
```

Copy `.env.example` to `.env` and fill in:

| Variable | Description |
|---|---|
| `DATABASE_URL` | `file:./dev.db` (SQLite) |
| `LLM_BASE_URL` | OpenAI-compatible base URL of the sponsor LLM API |
| `LLM_API_KEY` | Sponsor API key |
| `LLM_MODEL` | Model name |
| `NOTION_TOKEN` | Notion internal integration token (optional) |
| `NOTION_PARENT_PAGE_ID` | Notion page the integration was invited to (optional) |

Verify credentials with `npx tsx scripts/smoke.ts`.

## Deployment

```bash
npm run build
pm2 start npm --name backtrace -- start
```

## Known limitations

- Single-user MVP (no auth) — designed for the hackathon demo.
- Notion sync replaces page content on re-sync (block-level diffing out of scope).
- Smart search ranks up to the 200 most recent conversations per query.
- Give Back impact numbers and meal credits are clearly labeled demo simulations.
