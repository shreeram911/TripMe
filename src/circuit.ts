import { profileFor } from "./navigation.ts";
import { km, type Site } from "./holiday.ts";
import {
  road,
  visitStatus,
  initial,
  plan,
  type Road,
  type Candidate,
  length,
  duration,
} from "./engine.ts";
import type { Trip } from "./model.ts";
// Spread a bounded number of discovery queries across known district sites.
export function samplingSites(rows: Site[]) {
  const centers: Site[] = [];
  for (const row of rows) {
    if (centers.every((c) => km(c.xy, row.xy) > 18)) centers.push(row);
    if (centers.length === 3) break;
  }
  return centers;
}
export function order(start: number[], rows: Site[]) {
  const todo = rows.slice(),
    result: Site[] = [];
  let prev = start;
  while (todo.length) {
    todo.sort((a, b) => km(a.xy, prev) - km(b.xy, prev));
    const stop = todo.shift()!;
    prev = stop.xy;
    result.push(stop);
  }
  return result;
}
export const call = async (
  type: string,
  data: object,
  signal?: AbortSignal,
) => {
  const response = await fetch("/api/travel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, ...data }),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "Request limit reached. Try again later."
        : "Provider unavailable.",
    );
  return response.json();
};
export async function circuit(
  origin: Site,
  selected: Site[],
  date: string,
  time: string,
  budget: number,
  minutes: number,
  quick: boolean,
  signal: AbortSignal,
  settings = { people: 1, mode: "Car", allowance: 0 },
) {
  if (
    !selected.length ||
    !Number.isInteger(settings.people) ||
    settings.people < 1 ||
    settings.people > (settings.mode === "Car" ? 5 : 2) ||
    minutes <= 0 ||
    budget <= 0 ||
    settings.allowance < 0
  )
    throw Error("Check party size, time and budget.");
  const list = order(origin.xy, selected);
  const last = list.at(-1)!;
  const run = async (pts: number[][]) => {
    const v = road.parse(
      await call("route", { pts, costing: profileFor(settings.mode) }, signal),
    );
    if (
      v.legs.length !== pts.length - 1 ||
      v.legs.some((a) => !a.km) ||
      km(pts[0], v.line[0]) > 3 ||
      km(pts.at(-1)!, v.line.at(-1)!) > 3
    )
      throw Error("Route unavailable · check road access");
    return v;
  };
  const base = await run([origin.xy, last.xy]),
    home = await run([last.xy, origin.xy]);
  const q = {
    ...initial,
    from: origin.name,
    to: last.name,
    date,
    time,
    people: settings.people,
    mode: settings.mode,
    mileage: settings.mode === "Car" ? 15 : 40,
    other: settings.allowance,
    budget,
    back: date,
    returnTime: time,
    food: quick ? 0 : 400,
    room: quick ? 0 : 1800 * Math.ceil(settings.people / 2),
    detour: 5000,
    extra: 50000,
    purpose: quick ? "Quick getaway" : "Multi-destination",
  };
  const stops: Candidate[] = [];
  for (const [i, a] of list.slice(0, -1).entries()) {
    const route = await run([origin.xy, a.xy, last.xy]);
    stops.push({
      ...a,
      minutes: a.minutes || 60,
      hours: a.hours || "",
      index: i,
      d: 0,
      route,
      add: length(route) - length(base),
      delay: duration(route) - duration(base),
    });
  }
  const out =
    stops.length > 1
      ? await run([origin.xy, ...stops.map((a) => a.xy), last.xy])
      : stops[0]?.route || base;
  const t: Trip = {
    id: crypto.randomUUID(),
    q,
    r: {
      base,
      home,
      returnBase: home,
      options: stops,
      weather: "Forecast unavailable",
      warnings: ["Confirm entry, food, parking and toll allowances."],
    },
    out,
    stops,
    expenses: [],
    packing: [],
    done: [],
    history: [],
    journal: "",
  };
  const arrival = plan(q, t.r, out, stops).arrival;
  if (visitStatus(last.hours || "", arrival, last.minutes || 60) === "closed")
    throw Error(
      "Outside opening hours at " + last.name + ". Adjust the start time.",
    );
  const leave = new Date(
    arrival + (last.minutes || 60) * 60000 + 19800000,
  ).toISOString();
  q.back = leave.slice(0, 10);
  q.returnTime = leave.slice(11, 16);
  const p = plan(q, t.r, out, stops);
  if (
    p.elapsed > minutes ||
    (!quick && p.days > Math.ceil(minutes / 1440)) ||
    p.total > budget ||
    p.warnings.some((s) => /Outside opening|too early/.test(s))
  )
    throw Error(
      "This route needs " +
        Math.ceil(p.elapsed) +
        " minutes and ₹" +
        p.total +
        " over " +
        p.days +
        " calendar day(s). Try fewer stops or a wider limit.",
    );
  return t;
}
