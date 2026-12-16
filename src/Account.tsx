import { createClient, type User } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { type Trip, load, persist } from "./model";
import { listing } from "./holiday";
import { plan, road, initial, segment } from "./engine";
import { z } from "zod";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key) : null;
const stop = z.object({
  name: z.string(),
  kind: z.string(),
  xy: z.array(z.number()).length(2),
  minutes: z.number().min(1).max(600),
  hours: z.string(),
  route: road,
  source: z.string().optional(),
  checked: z.string().optional(),
  d: z.number(),
  index: z.number(),
  add: z.number(),
  delay: z.number(),
});
const strings = z.array(z.string());
const payload = z.object({
  id: z.uuid(),
  locked: strings.optional(),
  progress: z
    .object({
      done: strings,
      skipped: strings,
      active: z.boolean(),
      arrived: z.string().optional(),
      started: z.number().optional(),
    })
    .optional(),
  q: z.record(
    z.string(),
    z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.array(z.string()),
      z.object({ name: z.string(), xy: z.array(z.number()).length(2) }),
    ]),
  ),
  r: z.object({
    guide: z.array(listing).optional(),
    inserts: z
      .array(z.object({ before: z.string(), site: listing, via: road }))
      .optional(),
    coverage: z.string().optional(),
    segments: z.array(segment).optional(),
    base: road,
    returnBase: road.optional(),
    returnOptions: z.array(stop).optional(),
    returnStops: z.array(stop).optional(),
    services: z
      .array(
        z.object({
          name: z.string(),
          xy: z.array(z.number()).length(2),
          kind: z.string(),
          hours: z.string(),
        }),
      )
      .optional(),
    home: road.optional(),
    weather: z.string(),
    warnings: strings,
    options: z.array(stop),
  }),
  out: road,
  stops: z.array(stop),
  expenses: z.array(
    z.object({ title: z.string(), amount: z.number(), paid: z.string() }),
  ),
  packing: strings,
  done: strings,
  group: z.object({ names: strings, shares: z.array(z.number()) }).optional(),
  journal: z.string(),
  history: strings,
});
export default function Account({
  trips,
  write,
}: {
  trips: Trip[];
  write: (t: Trip) => void;
}) {
  const [user, set] = useState<User>(),
    [msg, say] = useState(""),
    [rows, list] = useState<
      { id: string; version: number; owner_id: string }[]
    >([]),
    [reports, review] = useState<{ id: string; body: string }[]>([]),
    [members, access] = useState<
      { trip_id: string; user_id: string; role: string }[]
    >([]),
    [reset, change] = useState(false);
  async function refresh() {
    if (!client) return;
    const r = await client.from("trips").select("id,version,owner_id");
    if (r.error) say(r.error.message);
    list(r.data || []);
    access((await client.from("members").select("*")).data || []);
    review((await client.from("feedback").select("*")).data || []);
  }
  useEffect(() => {
    if (!client) return;
    const c = client.auth.onAuthStateChange((e, s) => {
      set(s?.user);
      if (e === "PASSWORD_RECOVERY") change(true);
    });
    return () => c.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!client || !user) return;
    refresh();
    const channel = client
      .channel("trip-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trips" },
        refresh,
      )
      .subscribe();
    return () => {
      channel.unsubscribe();
    };
  }, [user]);
  if (!client)
    return (
      <div className="page">
        <h2>Device mode</h2>
        <p>
          Sign-in and group sync need a connected Supabase project. Your trips
          are available in this browser.
        </p>
        <a href="#trips">My trips →</a>
      </div>
    );
  const db = client;
  async function action(
    request: PromiseLike<{ error: { message: string } | null }>,
  ) {
    const r = await request;
    say(
      r.error?.message ||
        "Request complete. Check your email if verification is needed.",
    );
    if (!r.error && user) refresh();
  }
  async function upload(t: Trip) {
    const snapshot = { ...t, progress: load("journey-" + t.id, undefined) };
    const row = rows.find((a) => a.id === t.id),
      v = load("version" + t.id, 0);
    if (row && row.version !== v)
      return say(
        "Cloud version changed. Download it before editing. Export local changes first.",
      );
    const r = await (
      row
        ? db
            .from("trips")
            .update({ payload: snapshot })
            .eq("id", t.id)
            .eq("version", v)
        : db.from("trips").insert({ id: t.id, payload: snapshot })
    )
      .select("version")
      .single();
    if (r.data) persist("version" + t.id, r.data.version);
    say(r.error?.message || "Uploaded");
    refresh();
  }
  async function pull(id: string) {
    if (
      trips.some((a) => a.id === id) &&
      !confirm("Replace the local copy with this cloud version?")
    )
      return;
    try {
      const r = await db.from("trips").select("*").eq("id", id).single();
      const { progress, ...record } = payload.parse(r.data.payload);
      const t = record as unknown as Trip;
      if (
        t.id !== id ||
        Object.entries(initial).some(
          ([k, v]) => typeof t.q[k as keyof typeof initial] !== typeof v,
        )
      )
        throw Error();
      plan(t.q, t.r, t.out, t.stops);
      if (progress) persist("journey-" + id, { ...progress, active: false });
      write(t);
      persist("version" + id, r.data.version);
      location.hash = id;
    } catch {
      say("Trip inaccessible or invalid.");
    }
  }
  return (
    <div className="page">
      <h2>{user ? "Cloud trips" : "Sign in"}</h2>
      <p role="status">{msg}</p>
      {!user ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                email = String(f.get("email")),
                password = String(f.get("password")),
                mode = (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                );
              action(
                mode === "reset"
                  ? db.auth.resetPasswordForEmail(email, {
                      redirectTo: location.origin,
                    })
                  : mode === "join"
                    ? db.auth.signUp({ email, password })
                    : db.auth.signInWithPassword({ email, password }),
              );
            }}
          >
            <input required type="email" name="email" placeholder="Email" />
            <input
              type="password"
              name="password"
              minLength={8}
              placeholder="Password"
            />
            <div className="chips">
              <button className="primary">Sign in</button>
              <button value="join">Create account</button>
              <button value="reset">Reset password</button>
            </div>
          </form>
          <button
            onClick={() =>
              action(db.auth.signInWithOAuth({ provider: "google" }))
            }
          >
            Continue with Google
          </button>
        </>
      ) : (
        <>
          <p>Your member ID · {user.id}</p>
          <button onClick={() => action(db.auth.signOut())}>Sign out</button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action(
                db.auth.updateUser({
                  password: String(new FormData(e.currentTarget).get("pass")),
                }),
              );
            }}
          >
            <input
              name="pass"
              type="password"
              minLength={8}
              required
              placeholder="New password"
            />
            <button>{reset ? "Reset" : "Change"} password</button>
          </form>
          <p>
            Upload shares the full trip including journal and expenses with
            members. Downloads remain on the device after sign-out.
          </p>
          {trips.map((t) => (
            <button key={t.id} onClick={() => upload(t)}>
              Upload {t.q.from} → {t.q.to} · {t.id.slice(0, 6)}
            </button>
          ))}
          <button onClick={refresh}>Refresh cloud list</button>
          {rows.map((r) => (
            <div key={r.id} className="panel">
              <button onClick={() => pull(r.id)}>
                Download {r.id.slice(0, 6)} · v{r.version}
              </button>
              {r.owner_id === user.id && (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      action(
                        db.from("members").insert({
                          trip_id: r.id,
                          user_id: f.get("member"),
                          role: f.get("role"),
                        }),
                      );
                    }}
                  >
                    <input name="member" required placeholder="Member ID" />
                    <select name="role">
                      <option>viewer</option>
                      <option>editor</option>
                    </select>
                    <button>Grant access</button>
                  </form>
                  {members
                    .filter((a) => a.trip_id === r.id)
                    .map((a) => (
                      <button
                        key={a.user_id}
                        onClick={() =>
                          action(
                            db
                              .from("members")
                              .delete()
                              .eq("trip_id", r.id)
                              .eq("user_id", a.user_id),
                          )
                        }
                      >
                        Revoke {a.role} · {a.user_id}
                      </button>
                    ))}
                  <button
                    onClick={() =>
                      confirm("Delete cloud copy for everyone?") &&
                      action(db.from("trips").delete().eq("id", r.id))
                    }
                  >
                    Delete cloud copy
                  </button>
                </>
              )}
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              action(
                db
                  .from("feedback")
                  .insert({ body: new FormData(e.currentTarget).get("body") }),
              );
            }}
          >
            <textarea name="body" required placeholder="Feedback" />
            <button>Send feedback</button>
          </form>
          {user.app_metadata.role === "admin" && (
            <>
              <h3>Admin · {reports.length} reports</h3>
              {reports.map((r) => (
                <div key={r.id}>
                  {r.body}
                  <button
                    onClick={() =>
                      action(db.from("feedback").delete().eq("id", r.id))
                    }
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
