export const usingGemini = () =>
  process.env.AI_PROVIDER === "gemini" && !!process.env.GEMINI_KEY;
export class GeminiError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(
      status === 429
        ? "Gemini quota or rate limit reached. Check the API project or retry later."
        : status === 403 || status === 401
          ? "Gemini access denied. Check the server key and project permissions."
          : "Gemini unavailable. Check the model or connection and retry.",
    );
    this.status = status;
  }
}
export async function generate(
  prompt: string,
  mode: "ask" | "edit" | "research",
) {
  if (!usingGemini()) throw new GeminiError(503);
  const model = process.env.AI_MODEL || "gemini-3.1-flash-lite";
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(33000),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_KEY!,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        ...(mode === "research" ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: {
          maxOutputTokens: mode === "edit" ? 1024 : 3000,
          ...(mode === "edit"
            ? {
                responseMimeType: "application/json",
                responseJsonSchema: {
                  type: "object",
                  additionalProperties: false,
                  required: ["action"],
                  properties: {
                    action: { type: "string", enum: ["add", "remove", "keep"] },
                    stop: { type: "string" },
                    budget: { type: "number", minimum: 0 },
                    time: {
                      type: "string",
                      pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$",
                    },
                    night: { type: "boolean" },
                  },
                },
              }
            : {}),
        },
      }),
    },
  );
  if (!response.ok) throw new GeminiError(response.status);
  const candidate = (await response.json()).candidates?.[0];
  const text = candidate?.content?.parts
    ?.filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text || "")
    .join("")
    .trim();
  if (!text) throw new GeminiError(502);
  const meta = candidate.groundingMetadata;
  const citations: {
    url: string;
    title: string;
    start: number;
    end: number;
  }[] = [];
  for (const support of meta?.groundingSupports || []) {
    for (const index of support.groundingChunkIndices || []) {
      const web = meta.groundingChunks?.[index]?.web;
      if (
        web?.uri?.startsWith("https://") &&
        !citations.some((c) => c.url === web.uri)
      )
        citations.push({
          url: web.uri,
          title: web.title || "Source",
          start: support.segment?.startIndex || 0,
          end: support.segment?.endIndex || 0,
        });
    }
  }
  if (mode === "research" && !citations.length) throw new GeminiError(502);
  return {
    model,
    text,
    citations,
    suggestions: meta?.searchEntryPoint?.renderedContent,
    at: new Date().toISOString(),
  };
}
