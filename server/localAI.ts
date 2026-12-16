import type { IncomingMessage, ServerResponse } from "node:http";
import { usingGemini, generate, GeminiError } from "./gemini.ts";
import { z } from "zod";
const request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("disconnect") }),
  z.object({
    action: z.literal("ask"),
    question: z.string().trim().min(1).max(1200),
    key: z
      .string()
      .trim()
      .regex(/^sk-[A-Za-z0-9_-]{20,300}$/)
      .optional(),
  }),
]);
const initial = {
  key: process.env.OPENAI_API_KEY,
  provider: process.env.AI_PROVIDER,
  model: process.env.AI_MODEL,
};
let session = false,
  active = false,
  verified = false;
export default async function localAI(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  function reply(status: number, data: object) {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  }
  const host = req.headers.host || "";
  if (
    !/^127\.0\.0\.1:\d+$/.test(host) ||
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.origin !== "http://" + host ||
    req.headers["sec-fetch-site"] !== "same-origin" ||
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json"
  )
    return reply(403, { error: "Open the local TripMe preview on 127.0.0.1." });
  try {
    let buf = "";
    for await (const part of req) {
      buf += part;
      if (buf.length > 6000) return reply(413, { error: "Request too large." });
    }
    const parsed = request.safeParse(JSON.parse(buf));
    if (!parsed.success)
      return reply(400, { error: "Check the key format and your question." });
    const p = parsed.data;
    const state = () => ({
      configured: usingGemini() || !!process.env.OPENAI_API_KEY,
      provider: usingGemini() ? "Gemini" : "OpenAI",
      verified,
      session,
    });
    if (p.action === "status") return reply(200, state());
    if (active) return reply(409, { error: "A request is already running." });
    if (p.action === "disconnect") {
      if (session) {
        for (const [k, v] of Object.entries({
          OPENAI_API_KEY: initial.key,
          AI_PROVIDER: initial.provider,
          AI_MODEL: initial.model,
        })) {
          if (v === undefined) delete process.env[k];
          else process.env[k] = v;
        }
        session = verified = false;
      }
      return reply(200, state());
    }
    if (usingGemini()) {
      if (p.key || /(?:sk-|AQ\.|AIza)[A-Za-z0-9_-]{18,}/.test(p.question))
        return reply(400, { error: "Keep API keys out of travel questions." });
      active = true;
      try {
        const v = await generate(
          "You are TripAI, a travel planning assistant. Give concise travel advice. Distinguish estimates from verified facts. Never invent directions, opening times or prices. Question: " +
            p.question,
          "ask",
        );
        verified = true;
        return reply(200, { ...state(), answer: v.text, model: v.model });
      } catch (e) {
        verified = false;
        return reply(e instanceof GeminiError ? e.status : 503, {
          error:
            e instanceof GeminiError
              ? e.message
              : "Unable to reach Gemini. Try again.",
        });
      } finally {
        active = false;
      }
    }
    const token = p.key || process.env.OPENAI_API_KEY;
    if (!token || p.question.includes("sk-"))
      return reply(400, {
        error: "Use the masked field for the key and enter a travel question.",
      });
    active = true;
    try {
      const model =
        process.env.OPENAI_MODEL ||
        (p.key ? "gpt-4.1-mini" : process.env.AI_MODEL || "gpt-4.1-mini");
      const r = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          model,
          store: false,
          max_output_tokens: 380,
          input: [
            {
              role: "system",
              content:
                "You are TripMe's travel planner. Give concise practical itinerary ideas, using plain text. Do not imply live data or bookings. Mark uncertain facts and costs as estimates. Do not claim to have edited the trip.",
            },
            { role: "user", content: p.question },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (!p.key && r.status === 401) verified = false;
        return reply(r.status, {
          error:
            r.status === 401
              ? "OpenAI rejected this key. Check or replace it."
              : r.status === 429
                ? data.error?.code === "insufficient_quota"
                  ? "OpenAI reports insufficient API quota. Check your API project billing and limits."
                  : "OpenAI rate limit reached. Wait and retry."
                : [403, 404].includes(r.status)
                  ? "The API project cannot access this model. Check project permissions."
                  : "OpenAI could not complete the request. HTTP " + r.status,
        });
      }
      const answer = data.output?.find((v: any) => v.type === "message")
        ?.content?.[0]?.text;
      if (typeof answer !== "string" || !answer.trim())
        return reply(502, { error: "OpenAI returned no answer." });
      if (p.key) {
        process.env.OPENAI_API_KEY = p.key;
        process.env.AI_PROVIDER = "openai";
        process.env.AI_MODEL = model;
        session = true;
      }
      verified = true;
      return reply(200, { ...state(), answer, model: data.model || model });
    } finally {
      active = false;
    }
  } catch {
    return reply(503, {
      error: "Unable to reach OpenAI. Check connectivity and retry.",
    });
  }
}
