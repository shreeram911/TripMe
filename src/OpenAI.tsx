import { useEffect, useState, useRef } from "react";
type Result = {
  provider?: "Gemini" | "OpenAI";
  configured?: boolean;
  verified?: boolean;
  session?: boolean;
  error?: string;
  answer?: string;
  model?: string;
};
export function OpenAI({
  place = "",
  refresh,
}: {
  place?: string;
  refresh?: () => void;
}) {
  const [state, set] = useState<Result>({}),
    [busy, wait] = useState(false),
    ref = useRef<HTMLInputElement>(null);
  const local = location.hostname === "127.0.0.1";
  async function request(action: string, question?: string) {
    wait(true);
    const key = ref.current?.value.trim();
    if (ref.current) ref.current.value = "";
    try {
      const res = await fetch("/api/local-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          question,
          key: action === "ask" && key ? key : undefined,
        }),
      });
      const v = await res.json();
      if (!res.ok)
        set((s) => ({
          ...s,
          error: v.error || "Request failed",
          answer: undefined,
          verified: res.status === 401 ? false : s.verified,
        }));
      else {
        set(v);
        if (action !== "status") refresh?.();
      }
    } catch {
      set((s) => ({
        ...s,
        error: "Local server unavailable. Restart TripMe.",
        answer: undefined,
      }));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (local) void request("status");
  }, []);
  if (!local) return null;
  const provider = state.provider || "OpenAI";
  return (
    <section
      style={{
        padding: "18px",
        background: "var(--soft)",
        borderRadius: 18,
        margin: "14px 0",
      }}
    >
      <small>
        {provider} ·{" "}
        {state.verified
          ? "Connected"
          : state.configured
            ? "Configured · untested"
            : "Key required"}
      </small>
      <h3 style={{ margin: "6px 0 12px" }}>TripAI · Ask {provider}</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void request(
            "ask",
            String(new FormData(e.currentTarget).get("question")),
          );
        }}
      >
        {state.provider && !state.configured && (
          <label>
            OpenAI API key
            <input
              required
              disabled={busy}
              type="password"
              autoComplete="off"
              spellCheck={false}
              ref={ref}
              placeholder="Paste a new project key here"
            />
          </label>
        )}
        <label>
          Travel question
          <textarea
            style={{ width: "100%", minHeight: 90, resize: "vertical" }}
            required
            name="question"
            maxLength={1200}
            defaultValue={
              place ||
              "Suggest a local sightseeing itinerary. Ask me for the destination and travel dates first."
            }
          />
        </label>
        <p>
          Only this question is sent for the reply. API usage may cost money.{" "}
          {provider === "Gemini"
            ? "Gemini uses the server key."
            : "A new key stays in server memory until disconnected or restarted."}
        </p>
        <button className="primary" disabled={busy || !state.provider}>
          {busy
            ? "Please wait…"
            : state.configured
              ? "Ask " + provider
              : "Connect & test"}
        </button>
      </form>
      {state.session && (
        <button disabled={busy} onClick={() => request("disconnect")}>
          Disconnect
        </button>
      )}
      <div role="status" aria-live="polite">
        {state.error && <p>{state.error}</p>}
        {state.answer && (
          <>
            <small>
              {provider} · {state.model}
            </small>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {state.answer}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
