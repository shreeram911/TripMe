import { useEffect, useRef, useState } from "react";
import { call } from "./circuit";
import {
  km,
  category,
  dedupe,
  listing,
  type Site,
  type Move,
  sight,
  holiday,
} from "./holiday";
import { road, type Road, plan, length, duration, visitStatus } from "./engine";
import { type Trip, change, returnTrip, money, time } from "./model";
import { journey, view, type Progress } from "./journey";
import { profileFor, distances, snap } from "./navigation";
import { Credit, gallery } from "./Guide";
import Research from "./Research";
type Props = {
  address: string;
  t: Trip;
  pending: Move[];
  p: Progress;
  fix?: { xy: number[]; speed: number | null };
  route?: Road;
  at: number;
  open: boolean;
  selected?: Site;
  show: (s: Site[]) => void;
  close: () => void;
  write: (t: Trip) => void;
};
export default function Suggestions({
  t,
  address,
  pending,
  p,
  fix,
  route,
  at,
  open,
  selected,
  show,
  close,
  write,
}: Props) {
  const [m] = pending,
    [rows, set] = useState<Site[]>([]),
    [message, say] = useState(""),
    [dismissed, hide] = useState<string[]>([]),
    [proposal, preview] = useState<{
      trip: Trip;
      text: string;
      blocked: boolean;
    }>(),
    [busy, wait] = useState(false),
    [fee, charge] = useState(""),
    [minutes, visit] = useState(45);
  const bucket = useRef<{ xy: number[]; stamp: number } | undefined>(undefined),
    request = useRef<AbortController | null>(null),
    checking = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      checking.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!fix || !route || p.arrived || !navigator.onLine) return;
    const last = bucket.current;
    if (last && (Date.now() - last.stamp < 120000 || km(last.xy, fix.xy) < 1.5))
      return;
    bucket.current = { xy: fix.xy, stamp: Date.now() };
    const line = route.line.slice(at),
      d = distances(line);
    if (line.length < 2) return;
    const end = d.findIndex((n) => n >= 4),
      center = line[end === -1 ? line.length - 1 : end];
    const c = new AbortController();
    request.current?.abort();
    request.current = c;
    const fetchPlaces = (xy: number[]) =>
      call("services", { xy }, c.signal).catch(() => []);
    Promise.all([
      fetchPlaces(fix.xy),
      km(center, fix.xy) > 2 ? fetchPlaces(center) : [],
    ]).then((groups) => {
      if (c.signal.aborted) return;
      const all = dedupe([
        ...(t.r.guide || []),
        ...(t.r.services || []).map((a) => ({ ...a, kind: category(a.kind) })),
        ...groups
          .flat()
          .map((a) => ({ ...a, kind: category(a.kind) }))
          .filter((a) => listing.safeParse(a).success),
      ]);
      const priorities = t.q.interests || [t.q.interest];
      const list = all
        .filter(
          (a) =>
            !journeyNames.has(a.name) &&
            km(a.xy, fix.xy) < 9 &&
            snap(line, d, a.xy).offset < 2,
        )
        .sort(
          (a, b) =>
            Number(priorities.includes(b.kind)) -
              Number(priorities.includes(a.kind)) ||
            km(a.xy, fix.xy) - km(b.xy, fix.xy),
        );
      const chosen = dedupe([
        ...[
          "Fuel",
          "Food",
          "Stay",
          "Parking",
          "Toilet",
          "Hospital",
          "Rest",
        ].flatMap((k) => list.filter((a) => a.kind === k).slice(0, 1)),
        ...list.filter(sight).slice(0, 5),
      ]);
      set(chosen);
      if (!groups.flat().length)
        say("Live listings unavailable or empty. Showing saved matches.");
    });
  }, [fix, route, at, p.arrived]);
  const journeyNames = new Set(journey(t).map((a) => a.to.name));
  const visible = rows.filter((a) => !dismissed.includes(a.name));
  useEffect(() => show(visible), [rows, dismissed]);
  useEffect(() => {
    checking.current?.abort();
    preview(undefined);
    wait(false);
  }, [fee, minutes, t, open, route]);
  async function measure(site: Site) {
    if (!fix || !route || !profileFor(m.mode) || busy) return;
    const c = new AbortController();
    checking.current = c;
    wait(true);
    preview(undefined);
    say("");
    try {
      const siteWithTime = { ...site, minutes },
        costing = profileFor(m.mode);
      const run = async (pts: number[][]) =>
        road.parse(
          await call("route", { pts, costing, navigation: true }, c.signal),
        );
      const direct = await run([fix.xy, m.to.xy]),
        via = await run([fix.xy, site.xy, m.to.xy]);
      const add = length(via) - length(direct),
        delay = Math.ceil(duration(via) - duration(direct)),
        now = Date.now(),
        status = visitStatus(
          site.hours || "",
          now + via.legs[0].min * 60000,
          minutes,
        );
      const before = plan(t.q, t.r, t.out, t.stops);
      const q = { ...t.q, fees: t.q.fees + Number(fee) };
      let trip: Trip = { ...t, q };
      if (m.id.startsWith("city-")) {
        const scheduled = await run([m.from.xy, site.xy, m.to.xy]);
        trip.r = {
          ...t.r,
          inserts: [
            ...(t.r.inserts || []),
            { before: m.id, site: siteWithTime, via: scheduled },
          ],
        };
      } else {
        if (holiday(q))
          throw Error("Choose a local sightseeing leg for this stop.");
        const back = m.label === "Return",
          base = back ? t.r.returnBase || t.r.home! : t.r.base;
        const stops = [...(back ? t.r.returnStops || [] : t.stops)];
        if (stops.length >= 6)
          throw Error("This route is at its waypoint limit.");
        const index = stops.findIndex((a) => a.name === m.to.name);
        const single = await run([base.line[0], site.xy, base.line.at(-1)!]);
        stops.splice(index < 0 ? stops.length : index, 0, {
          ...siteWithTime,
          hours: site.hours || "",
          index: index < 0 ? stops.length : index,
          d: 0,
          route: single,
          add,
          delay,
        });
        trip = back ? await returnTrip(trip, stops) : await change(trip, stops);
      }
      c.signal.throwIfAborted();
      const after = plan(trip.q, trip.r, trip.out, trip.stops),
        actual = journey(trip);
      if (journey(t).some((old) => !actual.some((v) => old.id === v.id)))
        throw Error("Would displace a planned stop. Edit the itinerary first.");
      const warnings = [...after.warnings, ...(after.city?.alerts || [])];
      for (const a of after.city?.moves || []) {
        if (
          a.day ===
            after.city?.moves.find((x) => x.to.name === site.name)?.day &&
          visitStatus(a.to.hours || "", a.at + a.minutes * 60000, a.visit) ===
            "closed"
        )
          warnings.push("Outside opening hours: " + a.to.name);
      }
      if (deltaAboveBudget())
        warnings.push("Extra cost exceeds remaining funds.");
      function deltaAboveBudget() {
        return (
          after.total - before.total >
          t.q.budget - t.expenses.reduce((n, a) => n + a.amount, 0)
        );
      }
      if (delay + minutes > t.q.extra)
        warnings.push("Exceeds the time allowed for detours.");
      const delta = after.total - before.total;
      const blocked =
        status === "closed" ||
        warnings.some((s) =>
          /too early|conflicts with departure|Outside opening/.test(s),
        );
      preview({
        trip,
        blocked,
        text:
          site.name +
          " · " +
          add.toFixed(1) +
          " km extra · " +
          delay +
          " min travel + " +
          minutes +
          " min here. " +
          m.to.name +
          " ETA " +
          time(now + (duration(via) + minutes) * 60000) +
          ". Hours " +
          status +
          ". Plan change " +
          money(delta) +
          " · new total " +
          money(after.total) +
          ". " +
          (!fee ? "Entry unconfirmed and excluded. " : "") +
          warnings.join(" "),
      });
    } catch (e) {
      if (!c.signal.aborted)
        say(e instanceof Error ? e.message : "Route unavailable");
    } finally {
      if (!c.signal.aborted) wait(false);
    }
  }
  if (!open) return null;
  return (
    <div className="pit" role="region" aria-label="Journey options">
      <button onClick={close}>Close</button>
      {address && <p>Near {address}</p>}
      <h3>Remaining journey</h3>
      <p>{pending.map((a) => a.to.name).join(" → ")}</p>
      {selected && (
        <a href={view(selected)} target="_blank" rel="noreferrer">
          {selected.name} ↗
        </a>
      )}
      {fix?.speed != null && fix.speed > 1.4 ? (
        <p>Review recommendations when stopped.</p>
      ) : (
        <>
          <p>{message}</p>
          <Research t={t} sites={visible} />
          <label>
            Visit minutes{" "}
            <input
              type="number"
              min="1"
              max="600"
              value={minutes}
              onChange={(e) => visit(+e.target.value)}
            />
          </label>
          <label>
            Group cost ₹{" "}
            <input
              type="number"
              min="0"
              value={fee}
              placeholder="Unknown"
              onChange={(e) => charge(e.target.value)}
            />
          </label>
          {busy && <p>Checking road detour and remaining schedule…</p>}
          {proposal && (
            <div role="status">
              <p>{proposal.text}</p>
              <button
                disabled={proposal.blocked}
                onClick={() => {
                  write(proposal.trip);
                  close();
                }}
              >
                Confirm addition
              </button>
              <button onClick={() => preview(undefined)}>Cancel</button>
            </div>
          )}
          {visible.length === 0 && <p>No additional places confirmed ahead.</p>}
          {visible
            .sort(
              (a, b) =>
                Number(b.name === selected?.name) -
                Number(a.name === selected?.name),
            )
            .map((a) => (
              <article key={a.name}>
                {gallery[a.name] && (
                  <>
                    <img alt={a.name} src={"/" + gallery[a.name].path} />
                    <Credit name={a.name} />
                  </>
                )}
                <b>{a.name}</b>
                <p>
                  {a.kind} · {fix && km(fix.xy, a.xy).toFixed(1)} km direct ·{" "}
                  {a.hours || "Hours unknown"} · {a.price || "Price unknown"}
                </p>
                <a href={view(a)} target="_blank" rel="noreferrer">
                  View details ↗
                </a>
                <button
                  disabled={
                    busy ||
                    !!p.arrived ||
                    !Number.isInteger(minutes) ||
                    minutes < 1 ||
                    minutes > 600 ||
                    Number(fee) < 0
                  }
                  onClick={() => measure(a)}
                >
                  Preview detour
                </button>
                <button
                  onClick={() => {
                    hide([...dismissed, a.name]);
                    preview(undefined);
                  }}
                >
                  Dismiss
                </button>
              </article>
            ))}
        </>
      )}
    </div>
  );
}
