// Single abstraction point for the LLM API (Anthropic Messages API).
// Reads ANTHROPIC_API_KEY; model defaults to Haiku 5.5 (override with LLM_MODEL).

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type FileInput = { mediaType: string; base64: string };

export class LLMError extends Error {}

export const DEFAULT_MODEL = "claude-haiku-5-5";

type ApiMessage = { role: "user" | "assistant"; content: string | Record<string, unknown>[] };

async function callAnthropic(
  system: string,
  messages: ApiMessage[],
  maxTokens: number
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
  if (!apiKey) {
    throw new LLMError("LLM API is not configured. Set ANTHROPIC_API_KEY in .env");
  }

  const body = JSON.stringify({
    model,
    ...(system ? { system } : {}),
    messages,
    max_tokens: maxTokens,
  });

  let res: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body,
      });
      if (res.status !== 529 && res.status !== 503) break;
    } catch {
      res = undefined;
    }
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
  }
  if (!res) {
    throw new LLMError(
      "Could not reach the AI service. Check your internet connection and try again."
    );
  }

  if (!res.ok) {
    const errBody = await res.text();
    throw new LLMError(`LLM request failed (${res.status}): ${errBody.slice(0, 500)}`);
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

export async function chat(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const convo = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  return callAnthropic(system, convo, opts.maxTokens ?? 2000);
}

function parseJSONLoose(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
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
      return validate(parseJSONLoose(raw));
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new LLMError(`LLM did not return valid JSON: ${lastError}`);
}

// Same, but the user turn carries a PDF or image the model reads directly.
export async function chatFileJSON<T>(
  system: string,
  instruction: string,
  file: FileInput,
  validate: (raw: unknown) => T,
  opts: { maxTokens?: number } = {}
): Promise<T> {
  const block =
    file.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: file.mediaType, data: file.base64 } }
      : { type: "image", source: { type: "base64", media_type: file.mediaType, data: file.base64 } };

  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const content: Record<string, unknown>[] = [
      block,
      {
        type: "text",
        text:
          attempt === 0
            ? instruction
            : `${instruction}\n\nYour previous response was not valid JSON (${lastError}). Respond with ONLY valid JSON, no markdown fences.`,
      },
    ];
    const raw = await callAnthropic(system, [{ role: "user", content }], opts.maxTokens ?? 3000);
    try {
      return validate(parseJSONLoose(raw));
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new LLMError(`LLM did not return valid JSON: ${lastError}`);
}
