// Single abstraction point for the LLM API (Anthropic Messages API).
// Reads ANTHROPIC_API_KEY; model defaults to Haiku 5.5 (override with LLM_MODEL).

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export class LLMError extends Error {}

export const DEFAULT_MODEL = "claude-haiku-5-5";

export async function chat(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
  if (!apiKey) {
    throw new LLMError("LLM API is not configured. Set ANTHROPIC_API_KEY in .env");
  }

  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const convo = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: m.content }));

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      ...(system ? { system } : {}),
      messages: convo,
      max_tokens: opts.maxTokens ?? 2000,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new LLMError(`LLM request failed (${res.status}): ${body.slice(0, 500)}`);
  }

  const data = await res.json();
  const content = Array.isArray(data.content)
    ? data.content
        .filter((b: { type: string }) => b.type === "text")
        .map((b: { text: string }) => b.text)
        .join("")
    : undefined;
  if (typeof content !== "string" || !content) {
    throw new LLMError("LLM returned an unexpected response shape");
  }
  return content;
}

// Ask the LLM for strict JSON and parse it. Retries once on invalid JSON.
export async function chatJSON<T>(
  messages: ChatMessage[],
  validate: (raw: unknown) => T,
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<T> {
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt =
      attempt === 0
        ? messages
        : [
            ...messages,
            {
              role: "user" as const,
              content: `Your previous response was not valid JSON (${lastError}). Respond again with ONLY valid JSON, no markdown fences.`,
            },
          ];
    const raw = await chat(prompt, { ...opts, temperature: opts.temperature ?? 0.2 });
    try {
      const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "");
      return validate(JSON.parse(cleaned));
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new LLMError(`LLM did not return valid JSON: ${lastError}`);
}
