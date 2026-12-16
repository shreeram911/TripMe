import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Clock,
  MapPin,
  Heart,
  Plus,
  Check,
  Compass,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  GripVertical,
  SlidersHorizontal,
  TriangleAlert,
  Camera,
  ArrowUp,
  ArrowDown,
  Sparkles,
  LocateFixed,
  X,
  Bookmark,
} from "lucide-react";
import {
  type Trip,
  money,
  time,
  hours,
  mapLink,
  load,
  persist,
  change,
  returnTrip,
} from "./model";
import {
  type Input,
  type Candidate,
  visitStatus,
  transit,
  score,
  plan,
} from "./engine";
import {
  totals,
  direct,
  chooseOne,
  alternatives,
  optimise,
  dayGroups,
  describe,
  bestCombo,
  feasible,
} from "./decisions";
import { Credit, gallery } from "./Guide";
import { z } from "zod";
type Props = { t: Trip; write: (t: Trip) => void };
export const allStops = (v: Trip) => [...v.stops, ...(v.r.returnStops || [])];
export const diff = (n: number) => (n >= 0 ? "+" : "−") + money(Math.abs(n));
export function Quality({ t }: { t: Trip }) {
  const p = totals(t),
    urgent = p.warnings.filter((w) =>
      /too early|Outside opening|exceeds|access and restrictions|Charging stops/.test(
        w,
      ),
    );
  const online = t.r.options.filter((a) => a.source).length;
  return (
    <>
      {urgent.length > 0 && (
        <div className="important">
          <TriangleAlert size={15} />
          {urgent.join(" ")}
        </div>
      )}
      <details className="quality">
        <summary>
          <span className="dot" />
          {online ? online + " online matches" : "Check data sources"} ·{" "}
          {t.out.source.includes("saved") ? "Saved roads" : "Route details"}
        </summary>
        <p>
          {t.out.source} · {time(Date.parse(t.out.at))} IST
        </p>
        <p>{t.r.weather}</p>
        {p.warnings
          .filter((w) => !urgent.includes(w))
          .map((w) => (
            <p key={w}>{w}</p>
          ))}
        <p>
          Estimated allowances · confirm all prices and access before leaving.
        </p>
        <a href="#connections">Data settings ↗</a>
      </details>
    </>
  );
}
export function Metrics({ t, show }: { t: Trip; show: (n: string) => void }) {
  const p = totals(t),
    d = totals(direct(t)),
    q = t.q;
  const rows = [
    [
      q.estimatedRoad
        ? "Estimated driving time"
        : transit(q)
          ? "Transit time"
          : "Driving time",
      hours(p.drive),
    ],
    ...(p.city
      ? [
          [
            "Local travel",
            hours(p.city.moves.reduce((s, m) => s + m.minutes, 0)),
          ],
          [
            "Sightseeing",
            hours(
              p.city.moves.reduce(
                (s, m) =>
                  s + (/Morning|Afternoon|Evening/.test(m.label) ? m.visit : 0),
                0,
              ),
            ),
          ],
          ["Local fares", money(p.city.cost)],
        ]
      : [
          ["Visits", hours(p.sight)],
          ["Breaks", hours(p.rest)],
          ["Extra time on road", hours(p.drive - d.drive)],
        ]),
    ["Overall elapsed", hours(p.elapsed)],
    ...(!transit(q)
      ? [
          ["Extra distance", p.extra.toFixed(1) + " km"],
          [
            q.mode === "EV" ? "Electricity" : "Fuel",
            p.energy.toFixed(1) + (q.mode === "EV" ? " kWh" : " L"),
          ],
        ]
      : []),
  ];
  return (
    <>
      <small>TRIP ESTIMATE</small>
      <h2>{money(p.total)}</h2>
      <p>{money(p.total / (q.people + q.children))} / person</p>
      <div className={"gauge " + (p.total > q.budget ? "over" : "")}>
        <i
          style={{
            width: Math.min(100, (p.total / Math.max(q.budget, 1)) * 100) + "%",
          }}
        />
      </div>
      <b>
        {money(Math.abs(q.budget - p.total))}{" "}
        {p.total > q.budget ? "over budget" : "remaining"}
      </b>
      <button className="textLink" onClick={() => show("Budget")}>
        {p.total > q.budget ? "Optimise My Budget" : "View breakdown"}{" "}
        <ChevronRight size={15} />
      </button>
      <hr />
      <small>TIME & DISTANCE</small>
      {rows.map(([k, v]) => (
        <div className="metric" key={k}>
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
      <hr />
      <small>{q.to} arrival</small>
      <h4>{time(p.arrival)}</h4>
      {t.r.home && (
        <>
          <small>Back in {q.from}</small>
          <h4>{time(p.now)}</h4>
        </>
      )}
      <button
        className="suggest"
        onClick={() => show(p.total > q.budget ? "Savings" : "Assistant")}
      >
        <Sparkles size={17} />
        {p.total > q.budget ? "Find savings" : "Ask about this route"}
      </button>
    </>
  );
}
export function StopCard({
  t,
  a,
  index,
  back,
  open,
}: {
  t: Trip;
  a: Candidate;
  index: number;
  back: boolean;
  open: () => void;
}) {
  const chosen = (back ? t.r.returnStops || [] : t.stops).find(
      (b) => a.name === b.name,
    ),
    info = gallery[a.name];
  const base = direct(t),
    p = totals(chooseOne(base, a, back)),
    d = totals(base);
  return (
    <article className="place">
      <button className="placeButton" onClick={open}>
        {info ? (
          <img src={"/" + info.path} alt={a.name} />
        ) : (
          <span className="emptyArt">
            <Compass />
          </span>
        )}
        <span>
          <small>
            {index + 1} · {a.kind}
          </small>
          <b>{a.name}</b>
          <span>
            {a.add >= 0 ? "+" : ""}
            {a.add.toFixed(1)} km · {a.minutes} min visit
          </span>
        </span>
        {chosen ? <Check size={18} /> : <ChevronRight size={18} />}
      </button>
      <div className="costline">
        <span>
          {Math.round(p.drive - d.drive)} min extra driving ·{" "}
          {diff(p.total - d.total)}
        </span>
        <button onClick={open}>{chosen ? "Selected" : "View details"}</button>
      </div>
      <Credit name={a.name} />
    </article>
  );
}
export function Details({
  t,
  a,
  back,
  write,
  close,
  focus,
}: {
  t: Trip;
  a: Candidate;
  back: boolean;
  close: () => void;
  focus: () => void;
  write: (v: Trip) => void;
}) {
  const [saved, set] = useState(load<string[]>("savedStops", [])),
    [article, read] = useState<{ text: string; url: string; at: string }>(),
    [proposal, preview] = useState<Trip>(),
    [error, say] = useState("");
  const list = back ? t.r.returnStops || [] : t.stops,
    selected = list.some((v) => v.name === a.name),
    active = saved.includes(a.name);
  useEffect(() => {
    let mounted = true;
    const c = new AbortController();
    fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "article", name: a.name }),
      signal: c.signal,
    })
      .then((r) => r.json())
      .then((v) => {
        if (mounted)
          read(
            z
              .object({
                text: z.string(),
                url: z.url({ protocol: /^https$/ }),
                at: z.string(),
              })
              .parse(v),
          );
      })
      .catch(() => {});
    const stops = selected
      ? list.filter((b) => b.name !== a.name)
      : [...list, a].sort((a, b) => a.index - b.index);
    (back ? returnTrip(t, stops) : change(t, stops))
      .then((v) => {
        if (mounted) preview(v);
      })
      .catch(() => {
        if (mounted)
          say(
            "Combined route unavailable. You can replace the other stops on this leg.",
          );
      });
    return () => {
      mounted = false;
      c.abort();
    };
  }, [t, a, back]);
  const p = totals(t),
    next = proposal && totals(proposal),
    solo = totals(chooseOne(direct(t), a, back));
  const visit = (selected ? p : next || solo).events
    .filter((e) => e.label === "Visit " + a.name)
    .at(back ? -1 : 0);
  return (
    <div className="info">
      <button className="textLink" onClick={close}>
        <ChevronLeft size={17} /> All stops
      </button>
      {gallery[a.name] && (
        <>
          <img
            className="placePic"
            src={"/" + gallery[a.name].path}
            alt={a.name}
          />
          <Credit name={a.name} />
        </>
      )}
      <h3>{a.name}</h3>
      <p>{describe(a)}</p>
      <div className="chips">
        <button
          onClick={() => {
            const names = active
              ? saved.filter((v) => v !== a.name)
              : [...saved, a.name];
            set(names);
            persist("savedStops", names);
          }}
        >
          <Heart size={15} fill={active ? "currentColor" : "none"} />
          {active ? "Saved" : "Save"}
        </button>
        <button onClick={focus}>
          <LocateFixed size={15} />
          Locate
        </button>
      </div>
      <p>
        {t.q.interests?.includes(a.kind) ? "Matches your interests. " : ""}
        {a.add < 2
          ? "A short diversion from this road. "
          : "Worth comparing with your detour limit. "}
        {a.minutes} min suggested visit.
      </p>
      {visit && (
        <p>
          Visit {time(visit.at)} – {time(visit.at + visit.minutes * 60000)} ·{" "}
          {visitStatus(a.hours, visit.at, visit.minutes) === "unknown"
            ? "check hours"
            : visitStatus(a.hours, visit.at, visit.minutes)}
        </p>
      )}
      {next && proposal ? (
        <div className="impact">
          <small>IF YOU {selected ? "REMOVE" : "ADD"} THIS STOP</small>
          <h4>
            {(next.km - p.km).toFixed(1)} km change ·{" "}
            {diff(next.total - p.total)}
          </h4>
          <p>
            {Math.round(next.drive - p.drive)} min driving change ·{" "}
            {Math.round(next.sight - p.sight)} min visiting change
          </p>
          <p>
            {back ? "Arrive home" : "Reach " + t.q.to}{" "}
            {time(back ? next.now : next.arrival)}
          </p>
          <p>{money(next.total)} total · excludes unknown fees</p>
          {next.warnings
            .filter((w) => /budget|too early|Outside|exceeds/.test(w))
            .map((w) => (
              <p key={w}>{w}</p>
            ))}
          <button
            className="primary"
            onClick={() => {
              write(proposal);
              close();
            }}
          >
            {selected ? "Remove" : "Add to trip"}
          </button>
        </div>
      ) : error ? (
        <>
          <p>{error}</p>
          <button
            onClick={() => {
              say("");
              preview(chooseOne(t, a, back));
            }}
          >
            Preview replacement
          </button>
        </>
      ) : (
        <p>Checking this change…</p>
      )}
      <h4>About this stop</h4>
      {article && (
        <>
          <p>{article.text}…</p>
          <a href={article.url} target="_blank" rel="noreferrer">
            Wikipedia · CC BY-SA ↗
          </a>
        </>
      )}
      <p>
        Opening hours · {a.hours || "Unverified"}
        <br />
        Entry, parking, best time and accessibility · check locally. Confirm
        vehicle access.
      </p>
      {article && (
        <small>Article retrieved {time(Date.parse(article.at))}</small>
      )}
      <p>
        {a.source || "TripMe catalogue"} · Road measured{" "}
        {time(Date.parse(a.route.at))}
      </p>
      {["Location", "Nearby restaurants", "Attractions", "Parking"].map((s) => (
        <a
          key={s}
          href={mapLink(
            (s === "Location" ? "" : s + " near ") + a.name + " India",
          )}
          target="_blank"
          rel="noreferrer"
        >
          {s} ↗
        </a>
      ))}
      <a
        href={
          "https://www.youtube.com/results?search_query=" +
          encodeURIComponent(a.name + " travel")
        }
        target="_blank"
        rel="noreferrer"
      >
        Videos ↗
      </a>
    </div>
  );
}
import Savings from "./Savings";
export function Budget({ t, write }: Props) {
  const p = totals(t),
    q = t.q,
    [proposal, set] = useState(false),
    [segment, inspect] = useState(
      () => Object.entries(p.costs).sort((a, b) => b[1] - a[1])[0][0],
    );
  const items = Object.entries(p.costs),
    colors = [
      "#4b5fa9",
      "#bd9948",
      "#71b2c1",
      "#126d57",
      "#f4ad39",
      "#3c918e",
      "#c48053",
      "#a189bc",
      "#a1b3a8",
      "#e47754",
    ];
  let offset = 0;
  const assumptions = [
    ["budget", "Total group budget"],
    ["room", "Rooms / night"],
    ["food", "Meals / person / day"],
    [
      transit(q) ? "fare" : "rate",
      transit(q)
        ? q.groupFare
          ? "Group fare"
          : "Fare per person"
        : "Fuel or energy price",
    ],
    ["tolls", "Tolls"],
    ["fees", "Visits"],
    ["parking", "Parking"],
    ["activities", "Activities"],
    ["shopping", "Shopping"],
    ["other", "Other"],
    ["buffer", "Reserve %"],
  ] as const;
  const low = totals({
      ...t,
      q: { ...q, food: q.food * 0.9, room: q.room * 0.9, rate: q.rate * 0.9 },
    }).total,
    high = totals({
      ...t,
      q: { ...q, food: q.food * 1.1, room: q.room * 1.1, rate: q.rate * 1.1 },
    }).total;
  return (
    <>
      <small>GROUP BUDGET · {money(q.budget)}</small>
      <h2>{money(p.total)}</h2>
      <p>
        {money(p.total / (q.people + q.children))} each ·{" "}
        {money(Math.abs(q.budget - p.total))}{" "}
        {p.total > q.budget ? "over" : "left"}
      </p>
      <details>
        <summary>Confirm free charges</summary>
        <p>
          Unchecked zero allowances are unknown and excluded from the estimate.
          Positive amounts are estimates.
        </p>
        {["Tolls", "Parking", "Visits", "Activities"].map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={q.confirmedFree?.includes(name) || false}
              onChange={(e) =>
                write({
                  ...t,
                  q: {
                    ...q,
                    confirmedFree: e.target.checked
                      ? [...(q.confirmedFree || []), name]
                      : (q.confirmedFree || []).filter((v) => v !== name),
                  },
                })
              }
            />
            {name} confirmed free
          </label>
        ))}
      </details>
      <svg className="donut" viewBox="0 0 120 120">
        {items.map(([name, n], i) => {
          const start = offset,
            part = (n / (p.total || 1)) * 100;
          offset += part;
          return (
            <circle
              key={name}
              cx="60"
              cy="60"
              r="49"
              fill="none"
              stroke={colors[i % colors.length]}
              strokeWidth={segment === name ? 21 : 14}
              onClick={() => inspect(name)}
              onMouseEnter={() => inspect(name)}
              pathLength="100"
              strokeDasharray={part + " " + (100 - part)}
              strokeDashoffset={-start}
              transform="rotate(-90 60 60)"
            >
              <title>
                {name} · {money(n)}
              </title>
            </circle>
          );
        })}
        <text
          x="60"
          y="57"
          textAnchor="middle"
          fill="currentColor"
          fontSize="10"
        >
          {segment}
        </text>
        <text
          x="60"
          y="72"
          textAnchor="middle"
          fill="currentColor"
          fontSize="13"
          fontWeight="800"
        >
          {Math.round(
            (100 * (items.find(([k]) => k === segment)?.[1] || 0)) /
              (p.total || 1),
          )}
          %
        </text>
      </svg>
      {items.map(([name, n], i) => (
        <button
          type="button"
          key={name}
          className="metric slice"
          aria-pressed={segment === name}
          onClick={() => inspect(name)}
        >
          <span>
            <i style={{ background: colors[i % colors.length] }} />
            {name}
          </span>
          <b>{money(n)}</b>
        </button>
      ))}
      <p>
        Range {money(low)} – {money(high)} if meals, rooms and energy vary by
        ±10%.
      </p>
      <details>
        <summary>How this adds up</summary>
        <p>
          {p.mealDays} meal days × {q.people + q.children} people ×{" "}
          {money(q.food)} for meals. {p.nights} nights × {money(q.room)} for the
          whole group.{" "}
          {transit(q)
            ? (q.groupFare ? "Group fare" : "Fare per traveller") +
              (q.roundFare ? " · round trip." : " · each way.")
            : p.km.toFixed(2) +
              " km · " +
              p.energy.toFixed(3) +
              (q.mode === "EV" ? " kWh" : " L") +
              " × " +
              money(q.rate)}
          . Reserve {q.buffer}% on {money(p.subtotal)}. Unknown charges are
          excluded unless entered.
        </p>
      </details>
      <button className="primary" onClick={() => set(true)}>
        Optimise My Budget
      </button>
      {proposal && (
        <Savings
          t={t}
          goal={Math.min(q.budget, Math.floor(p.total * 0.9))}
          apply={(v) => {
            write(v);
            set(false);
          }}
          cancel={() => set(false)}
        />
      )}
      <details>
        <summary>Edit assumptions</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            write({
              ...t,
              q: {
                ...q,
                ...Object.fromEntries(
                  assumptions.map(([k]) => [k, Number(data.get(k))]),
                ),
              },
            });
            set(false);
            e.currentTarget.closest("details")!.open = false;
          }}
        >
          {assumptions.map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                name={k}
                required
                defaultValue={q[k] ?? 0}
                type="number"
                step="0.01"
                min="0"
                max={k === "buffer" ? 100 : 10000000}
              />
            </label>
          ))}
          <button>Update estimate</button>
        </form>
      </details>
    </>
  );
}
export function Compare({
  t,
  write,
  close,
  hover,
}: Props & { close: () => void; hover: (v?: Trip) => void }) {
  const [more, set] = useState<Trip[]>([]),
    [loading, wait] = useState(false);
  const base = totals(direct(t)),
    choices = alternatives(t, more);
  return (
    <div className="compare">
      <div className="row">
        <h3>Compare routes</h3>
        <button onClick={close} aria-label="Close comparison">
          <X />
        </button>
      </div>
      <p>
        Matching strategies share one route. Each option includes the same
        travel dates and cost assumptions. Times shown in IST.
      </p>
      {!transit(t.q) && (
        <button
          disabled={loading}
          onClick={async () => {
            wait(true);
            try {
              set([await bestCombo(t)]);
            } finally {
              wait(false);
            }
          }}
        >
          {loading
            ? "Measuring combinations…"
            : more.length
              ? "Combinations checked"
              : "Check multi-stop routes"}
        </button>
      )}
      <div className="matrix">
        {choices.map(({ names, trip }) => {
          const p = totals(trip),
            line = trip.out.line,
            x = line.map((a) => a[0]),
            y = line.map((a) => a[1]),
            minX = Math.min(...x),
            minY = Math.min(...y),
            scale =
              90 /
              Math.max(0.001, Math.max(...x) - minX, Math.max(...y) - minY);
          return (
            <section
              key={names.join()}
              onMouseEnter={() => hover(trip)}
              onMouseLeave={() => hover()}
            >
              <small>{names.join(" · ")}</small>
              <svg viewBox="0 0 110 105" width="112" height="86">
                <polyline
                  points={line
                    .map(([x, y]) =>
                      [8 + (x - minX) * scale, 97 - (y - minY) * scale].join(
                        ",",
                      ),
                    )
                    .join(" ")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
              </svg>
              <b>
                {allStops(trip)
                  .map((a) => a.name)
                  .join(" + ") || "No sightseeing stops"}
              </b>
              <h3>{money(p.total)}</h3>
              {[
                ["Distance", p.km.toFixed(1) + " km"],
                ["Driving", hours(p.drive)],
                ["Visits", hours(p.sight)],
                ["Breaks", hours(p.rest)],
                ["Reach destination", time(p.arrival)],
                ["Elapsed incl. stay", hours(p.elapsed)],
                ["Extra km", p.extra.toFixed(1)],
                ["Added cost", diff(p.total - base.total)],
              ].map(([k, v]) => (
                <div className="metric" key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
              <p>
                {p.sight
                  ? "More to see · allow time for visits"
                  : "Fewer stops · skips sightseeing"}
              </p>
              {!feasible(trip) && <p>Check your budget or time limits.</p>}
              <button
                onClick={() => {
                  write(trip);
                  close();
                }}
              >
                Choose route
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
export function Timeline({
  t,
  write,
  onStop,
}: {
  t: Trip;
  write: (v: Trip) => void;
  onStop: (p: Candidate, back: boolean) => void;
}) {
  const [msg, say] = useState(""),
    drag = useRef(-1);
  async function move(from: number, to: number) {
    const a = [...t.stops];
    if (from === to || from < 0 || to < 0 || to >= a.length) return;
    a.splice(to, 0, a.splice(from, 1)[0]);
    try {
      say("Checking road…");
      write(await change(t, a));
      say("");
    } catch {
      say("No road data for that order.");
    }
  }
  return (
    <>
      <label>
        Leave at · IST
        <input
          type="time"
          value={t.q.time}
          onChange={(e) => {
            if (e.target.value)
              write({ ...t, q: { ...t.q, time: e.target.value } });
          }}
        />
      </label>
      <p>{t.q.notes}</p>
      <p>{msg}</p>
      {dayGroups(t).map(([day, events], i) => (
        <section key={day} className="day">
          <small>
            DAY {i + 1} · {day}
          </small>
          {events.map((e, j) => {
            const back = e.back,
              stops = back ? t.r.returnStops || [] : t.stops,
              stop = stops.find((a) => e.label === "Visit " + a.name),
              k = stop ? stops.indexOf(stop) : -1;
            const fmt = (ms: number) =>
              new Date(ms).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Kolkata",
                hour12: false,
              });
            return (
              <div
                key={j}
                draggable={!!stop && !back}
                onDragStart={() => (drag.current = k)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!back && stop) move(drag.current, k);
                }}
              >
                <b>{e.label}</b>
                <small>
                  {fmt(e.at)}{" "}
                  {e.minutes > 0
                    ? "– " +
                      fmt(e.at + e.minutes * 60000) +
                      " · " +
                      hours(e.minutes)
                    : ""}
                </small>
                {e.cost > 0 && (
                  <p>
                    {e.km > 0 ? e.km.toFixed(1) + " km · " : ""}≈{" "}
                    {money(e.cost)}{" "}
                    {t.q.estimatedRoad
                      ? "vehicle estimate"
                      : transit(t.q)
                        ? "tickets"
                        : "energy"}
                  </p>
                )}
                {e.label.startsWith("Stay in") && (
                  <p>
                    {money(t.q.room)} / night ·{" "}
                    <a
                      href={mapLink("Hotels in " + t.q.to)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Find a stay ↗
                    </a>
                  </p>
                )}
                {e.label.startsWith("Arrive in") && (
                  <a
                    href={mapLink(e.label.slice(10))}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View place ↗
                  </a>
                )}
                {stop && (
                  <>
                    {gallery[stop.name] && (
                      <>
                        <img
                          src={"/" + gallery[stop.name].path}
                          alt={stop.name}
                        />
                        <Credit name={stop.name} />
                      </>
                    )}
                    <div className="chips">
                      <button onClick={() => onStop(stop, back)}>
                        <MapPin size={14} />
                        Details
                      </button>
                      {!back && (
                        <>
                          <button
                            aria-label="Move up"
                            disabled={!k}
                            onClick={() => move(k, k - 1)}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            aria-label="Move down"
                            disabled={k === stops.length - 1}
                            onClick={() => move(k, k + 1)}
                          >
                            <ArrowDown size={15} />
                          </button>
                        </>
                      )}
                    </div>
                    <label>
                      Visit minutes
                      <input
                        type="number"
                        min={1}
                        max={600}
                        defaultValue={stop.minutes}
                        onBlur={(e) => {
                          const minutes = +e.target.value;
                          if (
                            !Number.isInteger(minutes) ||
                            minutes < 1 ||
                            minutes > 600
                          ) {
                            e.target.value = String(stop.minutes);
                            return;
                          }
                          const a = stops.map((v) =>
                            v === stop ? { ...v, minutes } : v,
                          );
                          write(
                            back
                              ? { ...t, r: { ...t.r, returnStops: a } }
                              : { ...t, stops: a },
                          );
                        }}
                      />
                    </label>
                  </>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
