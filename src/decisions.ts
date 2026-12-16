import {
  plan,
  score,
  transit,
  length,
  duration,
  type Candidate,
  type Input,
  type Road,
} from "./engine.ts";
import { type Trip, change, returnTrip } from "./model.ts";
import { cities, key } from "./data.ts";
export const totals = (t: Trip) => plan(t.q, t.r, t.out, t.stops);
export const direct = (t: Trip): Trip => ({
  ...t,
  out: t.r.base,
  stops: [],
  r: { ...t.r, home: t.r.returnBase || t.r.home, returnStops: [] },
});
export function chooseOne(t: Trip, a: Candidate, back = false): Trip {
  return back
    ? {
        ...t,
        r: {
          ...t.r,
          returnBase: t.r.returnBase || t.r.home,
          home: a.route,
          returnStops: [a],
        },
      }
    : { ...t, out: a.route, stops: [a] };
}
export const feasible = (t: Trip) => {
  const p = totals(t);
  return (
    p.total <= t.q.budget &&
    !p.warnings.some((w) =>
      /Outside opening|exceeds your|too early|Requested stop/.test(w),
    )
  );
};
export function alternatives(t: Trip, more: Trip[] = []) {
  const zero = direct(t),
    all = [
      zero,
      ...t.r.options.map((p) => chooseOne(zero, p)),
      ...(t.r.returnOptions || []).map((p) => chooseOne(zero, p, true)),
      ...more,
      t,
    ].map((v) => ({
      v,
      p: totals(v),
      stops: [...v.stops, ...(v.r.returnStops || [])],
    }));
  const possible = all.filter((a) => feasible(a.v)),
    pool = possible.length ? possible : [all[0]];
  const prefer = (fn: (v: (typeof all)[number]) => number) =>
    [...pool].sort((a, b) => fn(b) - fn(a))[0];
  const strategies: [string, (typeof all)[number]][] = [
    ["Direct", all[0]],
    ["Fastest", prefer((a) => -a.p.drive - a.p.sight - a.p.rest)],
    ["Budget-friendly", prefer((a) => -a.p.total)],
    [
      "Balanced",
      prefer((a) =>
        a.stops.length
          ? 95 +
            Math.max(...a.stops.map((p) => score(p, t.q))) -
            a.p.sight * 0.16
          : 0,
      ),
    ],
    [
      "Scenic",
      prefer(
        (a) =>
          a.stops.filter((p) =>
            /Nature|Beach|Mountain|Wildlife|Waterfall|viewpoint/.test(p.kind),
          ).length *
            100 -
          a.p.extra,
      ),
    ],
    ["Maximum exploration", prefer((a) => a.stops.length * 1000 - a.p.extra)],
  ];
  const grouped = new Map<string, { names: string[]; trip: Trip }>();
  for (const [title, { v }] of strategies) {
    const k = [
      v.stops.map((p) => p.name).join(","),
      v.r.returnStops?.map((p) => p.name).join(",") || "",
    ].join("|");
    const entry = grouped.get(k) || { names: [], trip: v };
    entry.names.push(title);
    grouped.set(k, entry);
  }
  return [...grouped.values()];
}
export function optimise(t: Trip, goal = t.q.budget) {
  let q = { ...t.q };
  const p = totals(t);
  if (p.total <= goal) return t;
  const cut = (k: "room" | "food", weight: number) => {
    if (weight <= 0) return;
    const delta = totals({ ...t, q }).total - goal;
    if (delta > 0)
      q[k] = Math.max(
        Math.floor(q[k] * 0.7),
        q[k] - Math.ceil(delta / (weight * (1 + q.buffer / 100))),
      );
  };
  cut("room", p.nights);
  cut("food", p.mealDays * (q.people + q.children));
  const proposed = { ...t, q };
  return totals(proposed).total > goal &&
    totals(direct(proposed)).total < totals(proposed).total &&
    !q.must
    ? direct(proposed)
    : proposed;
}
export function dayGroups(t: Trip) {
  const p = totals(t),
    groups = new Map<string, typeof p.events>();
  for (const e of p.events) {
    let at = e.at,
      remaining = e.minutes;
    do {
      const local = new Date(at + 19800000),
        key = local.toISOString().slice(0, 10),
        next = Date.parse(key + "T00:00:00+05:30") + 86400000;
      const minutes = Math.min(remaining, (next - at) / 60000);
      if (!groups.has(key)) groups.set(key, []);
      const part = e.minutes ? minutes / e.minutes : 1;
      groups.get(key)!.push({
        ...e,
        at,
        minutes,
        km: e.km * part,
        cost: e.cost * part,
        offset:
          e.offset + (e.minutes ? ((at - e.at) / 60000 / e.minutes) * e.km : 0),
      });
      remaining -= minutes;
      at = next;
    } while (remaining > 0.0001 && groups.size < 368);
  }
  return [...groups];
}
export const describe = (a: Candidate) =>
  a.kind +
  " · " +
  (a.d < 1
    ? "Close to the main road"
    : a.d.toFixed(1) + " km from the route line");
export async function bestCombo(t: Trip) {
  let best = direct(t);
  for (const a of [...t.r.options].sort((a, b) => a.index - b.index)) {
    try {
      const v = await change(best, [...best.stops, a]);
      if (feasible(v)) best = v;
    } catch {}
    if (best.stops.length >= 5) break;
  }
  if (t.r.home)
    for (const a of t.r.returnOptions || []) {
      if (best.stops.some((s) => s.name === a.name)) continue;
      const v = chooseOne(best, a, true);
      if (feasible(v)) {
        best = v;
        break;
      }
    }
  return best;
}
