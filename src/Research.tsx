import { useState } from "react";
import { plan } from "./engine";
import type { Trip } from "./model";
import type { Site } from "./holiday";
type Result = {
  suggestions?: string;
  text: string;
  citations: { title: string; url: string; start: number; end: number }[];
  at: string;
};
export default function Research({ t, sites }: { t: Trip; sites: Site[] }) {
  const [result, set] = useState<Result>(),
    [status, say] = useState("");
  async function save() {
    if (!result) return;
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const db = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      );
      const { error } = await db
        .from("research_jobs")
        .insert({ query: { destination: t.q.to }, result, status: "complete" });
      if (error) throw error;
      say("Saved to your research history.");
    } catch {
      say("Cloud save unavailable. Check sign-in and database setup.");
    }
  }
  async function run() {
    const p = plan(t.q, t.r, t.out, t.stops);
    say("Researching…");
    set(undefined);
    try {
      const r = await fetch("/api/travel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "research",
          destination: t.q.to,
          origin: t.q.from,
          travellers: t.q.people + t.q.children,
          mode: t.q.mode,
          planned: p.total,
          date: t.q.date,
          departure: t.q.time,
          selected: t.stops.map((v) => v.name),
          interests: (t.q.interests || [t.q.interest]).join(", ").slice(0, 300),
          budget: Math.max(
            0,
            t.q.budget -
              Math.max(
                p.total,
                t.expenses.reduce((n, v) => n + v.amount, 0),
              ),
          ),
          minutes: t.q.extra,
          places: sites.slice(0, 8).map((a) => ({
            name: a.name,
            kind: a.kind,
            minutes: a.minutes,
            delay: "delay" in a ? a.delay : undefined,
            add: "add" in a ? a.add : undefined,
          })),
        }),
        signal: AbortSignal.timeout(38000),
      });
      if (!r.ok) throw Error();
      set(await r.json());
      say("");
    } catch {
      say(
        "Cited research unavailable. Check the server key, model and connection.",
      );
    }
  }
  if (!sites.length) return null;
  return (
    <div className="impact">
      <button onClick={run} disabled={status === "Researching…"}>
        Trip AI · Research & rank
      </button>
      <small>{status || "Web search uses your configured AI provider."}</small>
      {result && (
        <>
          <p style={{ whiteSpace: "pre-wrap" }}>{result.text}</p>
          {result.citations.map((a, i) => (
            <a key={i} href={a.url} rel="noreferrer" target="_blank">
              {" "}
              [{i + 1}] {a.title} ↗{" "}
            </a>
          ))}
          {result.suggestions && (
            <iframe
              title="Google Search suggestions"
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              style={{ width: "100%", border: 0 }}
              srcDoc={result.suggestions}
            />
          )}
          <small>Retrieved {result.at.slice(0, 10)}</small>
          {import.meta.env.VITE_SUPABASE_URL && (
            <button onClick={save}>Save research to account</button>
          )}
        </>
      )}
    </div>
  );
}
