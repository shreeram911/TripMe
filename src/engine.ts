import { profileFor } from "./navigation.ts";
import {
  holidayEnd,
  cityPlan,
  destination,
  holiday,
  fare,
  listing,
} from "./holiday.ts";
export const segment = z.object({
  key: z.string(),
  mode: z.string(),
  provider: z.string(),
  line: z.array(z.array(z.number()).length(2)).min(2),
  km: z.number().nonnegative(),
  min: z.number().nonnegative(),
});
import { z } from "zod";
import { cities, places, key, type Place } from "./data.ts";
export const point = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
export const road = z.object({
  turns: z
    .array(
      z.object({
        at: z.number().int().nonnegative(),
        text: z.string(),
        street: z.string(),
        seconds: z.number().nonnegative(),
      }),
    )
    .optional(),
  legs: z
    .array(
      z.object({ km: z.number().nonnegative(), min: z.number().nonnegative() }),
    )
    .min(1),
  line: z.array(point).min(2),
  source: z.string(),
  at: z.string(),
});
export type Road = z.infer<typeof road>;
export const modes = ["Car", "Motorcycle", "Scooter", "SUV", "EV", "Rental"];
export const initial = {
  from: "",
  to: "",
  date: "",
  time: "07:00",
  back: "",
  people: 2,
  children: 0,
  budget: 12000,
  mode: "Car",
  model: "",
  mileage: 15,
  rate: 100,
  tank: 40,
  range: 300,
  charge: 90,
  capacity: 45,
  speed: 60,
  rest: 120,
  maxDrive: 9,
  night: true,
  corridor: 20,
  detour: 50,
  extra: 150,
  food: 400,
  room: 1800,
  tolls: 0,
  fees: 0,
  other: 0,
  buffer: 10,
  interest: "All",
  exclude: "",
  must: "",
  notes: "",
};
export type Input = typeof initial & {
  originMatch?: { name: string; xy: number[] };
  targetMatch?: { name: string; xy: number[] };
  purpose?: string;
  terminal?: string;
  departureTerminal?: string;
  holidayDays?: number;
  estimatedRoad?: boolean;
  roomQuotes?: string[];
  boarding?: string;
  carrier?: string;
  roundFare?: boolean;
  groupFare?: boolean;
  localMode?: string;
  legModes?: string[];
  localPicks?: string[];
  omit?: string[];
  hotel?: string;
  bufferMinutes?: number;
  shopping?: number;
  checkin?: string;
  checkout?: string;
  parking?: number;
  activities?: number;
  stay?: string;
  diet?: string;
  fare?: number;
  transitMinutes?: number;
  returnTime?: string;
  confirmedFree?: string[];
  interests?: string[];
  returnMinutes?: number;
};
export const transit = (q: Input) =>
  !!q.estimatedRoad || ["Bus", "Train", "Flight"].includes(q.mode);
export const score = (a: Candidate, q: Input) =>
  (q.must && a.name.toLowerCase().includes(q.must.toLowerCase()) ? 1000 : 0) +
  ((q.interests || [q.interest]).includes(a.kind) ? 60 : 0) +
  (a.hours ? 3 : 0) -
  Math.max(0, a.delay) * 0.5 -
  Math.max(0, a.add) * 0.35;

export const length = (r: Road) => r.legs.reduce((s, l) => s + l.km, 0);
export const duration = (r: Road) => r.legs.reduce((s, l) => s + l.min, 0);
const legMinutes = (km: number, min: number, q: Input) =>
  Math.ceil(Math.max(min, (km / q.speed) * 60));
export const drivingMinutes = (road: Road, q: Input) =>
  road.legs.reduce((n, l) => n + legMinutes(l.km, l.min, q), 0);
export function nearby(line: number[][], list: Place[], q: Input) {
  return [...new Map(list.map((p) => [p.name.toLowerCase(), p])).values()]
    .filter(
      (p) =>
        !q.exclude
          .toLowerCase()
          .split(",")
          .some((s) => s.trim() && p.name.toLowerCase().includes(s.trim())),
    )
    .map((p) => {
      let d = Infinity,
        index = 0;
      for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1],
          k = 111 * Math.cos((y * Math.PI) / 180),
          a = (p.xy[0] - x) * k,
          b = (p.xy[1] - y) * 111,
          u = (line[i][0] - x) * k,
          v = (line[i][1] - y) * 111,
          t = Math.max(0, Math.min(1, (a * u + b * v) / (u * u + v * v || 1))),
          r = Math.hypot(a - t * u, b - t * v);
        if (r < d) {
          d = r;
          index = i + t;
        }
      }
      return { ...p, d, index };
    })
    .filter((p) => p.d <= q.corridor)
    .sort((a, b) => a.d - b.d);
}
export type Candidate = ReturnType<typeof nearby>[number] & {
  add: number;
  delay: number;
  route: Road;
  source?: string;
  title?: string;
  checked?: string;
};
export type Research = {
  guide?: z.infer<typeof listing>[];
  inserts?: { before: string; site: z.infer<typeof listing>; via: Road }[];
  coverage?: string;
  segments?: z.infer<typeof segment>[];
  base: Road;
  returnBase?: Road;
  returnOptions?: Candidate[];
  returnStops?: Candidate[];
  services?: { name: string; kind: string; xy: number[]; hours: string }[];
  home?: Road;
  options: Candidate[];
  warnings: string[];
  weather: string;
};
export function visitStatus(hours: string, at: number, minutes: number) {
  if (hours === "24/7") return "open";
  const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(hours);
  if (!m) return "unknown";
  const start = +m[1] * 60 + +m[2],
    end = +m[3] * 60 + +m[4],
    arrival = (at / 60000 + 330) % 1440;
  if (start >= end || end > 1440 || +m[2] > 59 || +m[4] > 59) return "unknown";
  return arrival >= start && arrival + minutes <= end ? "open" : "closed";
}
export function validate(q: Input) {
  if (
    !q.from.trim() ||
    !q.to.trim() ||
    q.from.trim().toLowerCase() === q.to.trim().toLowerCase()
  )
    throw Error("Choose two different places.");
  if (
    !z.iso.date().safeParse(q.date).success ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(q.time) ||
    (q.back && !z.iso.date().safeParse(q.back).success) ||
    !q.date ||
    !q.time ||
    (q.back && q.back < q.date)
  )
    throw Error("Check departure and return dates.");
  if (
    [
      q.speed,
      q.rest,
      q.maxDrive,
      q.people,
      q.mode === "EV" ? q.range : q.mileage,
      q.mode === "EV" ? q.capacity : q.tank,
    ].some((n) => n <= 0) ||
    Object.values(q).some(
      (v) => typeof v === "number" && (!Number.isFinite(v) || v < 0 || v > 1e8),
    ) ||
    q.charge > 100 ||
    q.charge <= 15 ||
    (q.interests !== undefined &&
      (!Array.isArray(q.interests) ||
        q.interests.some((a) => typeof a !== "string"))) ||
    (q.back && Date.parse(q.back) - Date.parse(q.date) > 365 * 86400000) ||
    !Number.isInteger(q.people + q.children) ||
    !Number.isInteger(q.people) ||
    q.people + q.children > 100 ||
    (q.returnTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(q.returnTime)) ||
    (q.legModes !== undefined &&
      (!Array.isArray(q.legModes) ||
        q.legModes.some((v) => typeof v !== "string"))) ||
    (q.holidayDays !== undefined &&
      (!Number.isInteger(q.holidayDays) ||
        q.holidayDays < 1 ||
        q.holidayDays > 366)) ||
    (transit(q) && (!q.transitMinutes || q.fare === undefined))
  )
    throw Error("Check vehicle, group and cost settings.");
}
export async function research(
  q: Input,
  signal: AbortSignal,
  stage: (s: string) => void,
) {
  validate(q);
  const warnings: string[] = [];
  const api = async (type: string, args: object) => {
    const r = await fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, ...args }),
      signal,
    });
    if (!r.ok) throw Error("Provider unavailable");
    return r.json();
  };
  const locate = async (name: string) => {
    const n =
      (
        {
          bangalore: "bengaluru",
          mysore: "mysuru",
          panaji: "goa",
          madikeri: "coorg",
        } as Record<string, string>
      )[name.trim().toLowerCase()] || name.trim().toLowerCase();
    const city = Object.keys(cities).find((c) => c.toLowerCase() === n);
    if (city) return cities[city];
    if (/^-?[\d.]+,\s*-?[\d.]+$/.test(n))
      return point.parse(n.split(",").map(Number).reverse());
    try {
      return point.parse(await api("locate", { name }));
    } catch {
      throw Error(
        "Could not locate " +
          name +
          ". Try a listed city or latitude, longitude.",
      );
    }
  };
  stage("Locating both ends of your journey");
  const [x, y] = await Promise.all([
    q.originMatch?.name === q.from
      ? point.parse(q.originMatch.xy)
      : locate(q.from),
    q.targetMatch?.name === q.to ? point.parse(q.targetMatch.xy) : locate(q.to),
  ]);
  if (key([x]) === key([y])) throw Error("Choose two different places.");
  stage("Researching " + q.to + " · attractions, stays and food");
  const city = await destination(y, api, signal);
  signal.throwIfAborted();
  stage(
    transit(q)
      ? "Applying your timetable"
      : "Finding outbound and return roads",
  );
  if (transit(q)) {
    const sample: Road = {
      legs: [{ km: 0, min: q.transitMinutes! }],
      line: [point.parse(x), point.parse(y)],
      at: new Date().toISOString(),
      source: "User timetable · schematic only",
    };
    const home = q.back
      ? {
          ...sample,
          line: [...sample.line].reverse(),
          legs: [{ km: 0, min: q.returnMinutes || q.transitMinutes! }],
        }
      : undefined;
    return {
      ...city,
      base: sample,
      home,
      options: [],
      weather: q.estimatedRoad
        ? "Road unavailable · verify driving conditions"
        : "Check with your carrier",
      warnings: [
        "Travel time and fares come from your entries. No road distances or roadside visits assumed.",
      ],
    };
  }
  const snapshots =
    profileFor(q.mode) !== "auto"
      ? {}
      : await fetch("/roads.json", { signal })
          .then((r) => r.json())
          .catch(() => ({}));
  let savedOnly = false;
  const route = async (pts: number[][]) => {
    const saved = snapshots[key(pts)];
    const valid = (value: unknown) => {
      const v = road.parse(value);
      if (
        v.legs.length !== pts.length - 1 ||
        v.legs.some((l) => l.km <= 0 || l.min <= 0) ||
        [0, 1].some(
          (i) =>
            Math.hypot(
              ...v.line[i ? v.line.length - 1 : 0].map(
                (x, k) => x - pts[i ? pts.length - 1 : 0][k],
              ),
            ) > 0.08,
        )
      )
        throw Error("Invalid road geometry");
      return v;
    };
    if (savedOnly && saved) return valid(saved);
    try {
      return valid(await api("route", { pts, costing: profileFor(q.mode) }));
    } catch {
      signal.throwIfAborted();
      if (saved) {
        if (pts.length === 2) savedOnly = true;
        return valid(saved);
      }
      throw Error("Route unavailable. You can still explore the destination.");
    }
  };
  const base = await route([x, y]),
    home = q.back ? await route([y, x]) : undefined;
  if (holiday(q))
    return {
      ...city,
      base,
      home,
      returnBase: home,
      weather: await api("weather", { xy: y, date: q.date }).catch(
        () => "Forecast unavailable",
      ),
      warnings: [],
      options: [],
    };
  stage("Searching the corridor and destination");
  const sample = (r: Road) =>
    Array.from(
      { length: Math.min(30, r.line.length) },
      (_, i) =>
        r.line[
          Math.round(
            (i * (r.line.length - 1)) / (Math.min(30, r.line.length) - 1),
          )
        ],
    );
  const placeSchema = z.object({
    name: z.string(),
    xy: point,
    kind: z.string(),
    minutes: z.number().positive().max(600),
    hours: z.string(),
    source: z.string().optional(),
    checked: z.string().optional(),
  });
  const listOf = (type: string, args: object) =>
    api(type, args)
      .then((a) => z.array(placeSchema).parse(a))
      .catch(() => []);
  const wikiPoints = [y, x];
  // Weight samples by kilometres, so winding roads don't crowd out long highway stretches.
  for (const route of [base, ...(home ? [home] : [])]) {
    const pts = route.line;
    const distances = [0];
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1];
      distances.push(
        distances[i - 1] +
          111 *
            Math.hypot(
              (pts[i][0] - x) * Math.cos((y * Math.PI) / 180),
              pts[i][1] - y,
            ),
      );
    }
    const span = distances.at(-1)!;
    const count = Math.min(6, Math.ceil(span / 20));
    for (let j = 1; j <= count && wikiPoints.length < 9; j++) {
      const at = (j * span) / (count + 1);
      const i = distances.findIndex((v) => v >= at);
      if (i < 1) continue;
      const mix = (at - distances[i - 1]) / (distances[i] - distances[i - 1]);
      const xy = point.parse(
        pts[i].map((v, k) => pts[i - 1][k] + mix * (v - pts[i - 1][k])),
      );
      if (
        wikiPoints.every(([x, y]) => Math.hypot(x - xy[0], y - xy[1]) > 0.075)
      )
        wikiPoints.push(xy);
    }
  }
  async function wikiSearch() {
    const rows = [];
    for (let i = 0; i < wikiPoints.length; i += 3) {
      signal.throwIfAborted();
      rows.push(
        ...(
          await Promise.all(
            wikiPoints.slice(i, i + 3).map((xy) => listOf("near", { xy })),
          )
        ).flat(),
      );
    }
    return rows;
  }
  const [wiki, poi, services, weather] = await Promise.all([
    wikiSearch(),
    Promise.all(
      [base, ...(home ? [home] : [])].map((r) =>
        listOf("places", { line: sample(r), width: q.corridor }),
      ),
    ).then((a) =>
      a.flat().map((b) => ({
        ...b,
        source: "OpenStreetMap",
        checked: new Date().toISOString(),
      })),
    ),
    Promise.all([x, y].map((xy) => api("services", { xy }).catch(() => [])))
      .then((v) => v.flat())
      .then((d) =>
        z
          .array(
            z.object({
              name: z.string(),
              kind: z.string(),
              xy: point,
              hours: z.string(),
            }),
          )
          .parse(d),
      )
      .catch(() => []),
    api("weather", { xy: y, date: q.date })
      .then((v) => z.string().parse(v))
      .catch(() => "Forecast unavailable"),
  ]);
  signal.throwIfAborted();
  if (!wiki.length && !poi.length)
    warnings.push("No online places returned. Using the saved catalogue.");
  if (!services.length)
    warnings.push(
      "Nearby hotels, restaurants and charging points require a separate map check.",
    );
  stage("Matching interests and vehicle requirements");
  const byName = new Map(
    [...wiki, ...poi].map((p) => [p.name.toLowerCase(), p]),
  );
  const placesWithSources = places.map((a) => {
    const match = byName.get(a.name.toLowerCase());
    return match &&
      Math.hypot(a.xy[0] - match.xy[0], a.xy[1] - match.xy[1]) < 0.025
      ? { ...match, xy: a.xy, kind: a.kind }
      : a;
  });
  let requests = 0,
    omitted = 0;
  async function candidates(
    road: Road,
    a: number[],
    b: number[],
    returning: boolean,
  ) {
    const list = nearby(
      road.line,
      [
        ...placesWithSources,
        ...[...byName.values()].filter(
          (p) =>
            !places.some((a) => a.name.toLowerCase() === p.name.toLowerCase()),
        ),
      ],
      q,
    )
      .filter((p) => !p.xy.every((v, i) => v === b[i]))
      .sort(
        (a, b) =>
          Number(
            !!q.must && b.name.toLowerCase().includes(q.must.toLowerCase()),
          ) -
            Number(
              !!q.must && a.name.toLowerCase().includes(q.must.toLowerCase()),
            ) ||
          Number(q.interests?.includes(b.kind) || b.kind === q.interest) -
            Number(q.interests?.includes(a.kind) || a.kind === q.interest) ||
          Number("source" in b) - Number("source" in a),
      );
    const options: Candidate[] = [];
    let fresh = 0;
    for (const p of list) {
      if (options.length >= 9) break;
      signal.throwIfAborted();
      const pts = [a, p.xy, b];
      if (
        (!snapshots[key(pts)] &&
          (requests >= 6 || fresh >= (returning ? 2 : 4))) ||
        (!savedOnly && requests >= 8)
      ) {
        omitted++;
        continue;
      }
      if (!savedOnly || !snapshots[key(pts)]) requests++;
      if (!snapshots[key(pts)]) {
        fresh++;
      }
      stage((returning ? "Return" : "Outbound") + " · measuring " + p.name);
      try {
        const r = await route(pts);
        if (r.legs.length !== 2) throw Error();
        const add = length(r) - length(road),
          delay = drivingMinutes(r, q) - drivingMinutes(road, q);
        options.push({ ...p, add, delay, route: r });
      } catch {
        omitted++;
      }
    }
    return options.sort((a, b) => score(b, q) - score(a, q));
  }
  const options = await candidates(base, x, y, false),
    returnOptions = home ? await candidates(home, y, x, true) : [];
  signal.throwIfAborted();
  if (omitted)
    warnings.push(
      "Showing measured detours only. Other places were outside the routing limit or unavailable.",
    );
  stage("Checking opening windows and calculating costs");
  return {
    base,
    home,
    ...city,
    returnBase: home,
    options,
    returnOptions,
    services,
    weather,
    warnings,
  };
}
export function plan(q: Input, r: Research, out: Road, stops: Candidate[]) {
  validate(q);
  if (
    out.legs.length !== stops.length + 1 ||
    !!r.home !== !!q.back ||
    (r.home && r.home.legs.length !== (r.returnStops || []).length + 1)
  )
    throw Error("Recalculate this route.");
  const publicMode = transit(q);
  if (
    !transit(q) &&
    [out, ...(r.home ? [r.home] : [])].some((a) =>
      a.legs.some((l) => l.min > 525600 || l.km > 50000),
    )
  )
    throw Error("Invalid route data.");
  const start = Date.parse(q.date + "T" + q.time + ":00+05:30"),
    events: {
      label: string;
      at: number;
      minutes: number;
      km: number;
      offset: number;
      back: boolean;
      cost: number;
    }[] = [],
    warnings = [...r.warnings];
  let now = start,
    drive = 0,
    rest = 0,
    daily = 0,
    since = 0,
    overnights = 0;
  let offset = 0,
    back = false;
  const push = (label: string, minutes = 0, km = 0) => {
    const cost =
      km > 0 && !["Walk", "Bicycle"].includes(q.mode)
        ? (km / (q.mode === "EV" ? q.range : q.mileage)) *
          (q.mode === "EV" ? q.capacity : 1) *
          q.rate
        : publicMode && label.startsWith(q.mode + " to ")
          ? fare(q) / (q.back ? 2 : 1)
          : 0;
    events.push({ label, at: now, minutes, km, offset, back, cost });
    offset += km;
    now += minutes * 60000;
  };
  const clock = () => (now / 60000 + 330) % 1440;
  const ev = q.mode === "EV",
    full = ["Walk", "Bicycle"].includes(q.mode)
      ? Infinity
      : ev
        ? q.range * 0.85
        : q.tank * q.mileage * 0.9;
  let left = ev ? (q.range * (q.charge - 15)) / 100 : full;
  function overnight() {
    const h = clock();
    push(
      "Overnight rest · arrange a stay",
      Math.max(480, (h >= 360 ? 1800 : 360) - h),
    );
    daily = since = 0;
    overnights++;
  }
  function travel(route: Road, dest: string, via: Candidate[]) {
    if (publicMode) {
      const m =
        route === out
          ? q.transitMinutes!
          : q.returnMinutes || q.transitMinutes!;
      push(q.mode + " to " + dest, m);
      drive += m;
      push("Arrive in " + dest);
      return;
    }
    route.legs.forEach(({ km, min }, i) => {
      let remain = legMinutes(km, min, q),
        pace = km / (remain || 1);
      let guard = 0;
      while (remain > 0.001) {
        if (++guard > 200) throw Error("Unworkable range or driving limits.");
        if (
          daily >= q.maxDrive * 60 - 0.001 ||
          (q.night && (clock() >= 1200 || clock() < 360))
        ) {
          overnight();
          continue;
        }
        if (left < 0.001) {
          const t = ev ? 45 : 10;
          push(ev ? "Charge · verify charger" : "Refuel · confirm station", t);
          rest += t;
          left = full;
          since = 0;
          continue;
        }
        if (since >= q.rest - 0.001) {
          push("Meal / stretch break", 20);
          rest += 20;
          since = 0;
          continue;
        }
        const t = Math.min(
          remain,
          q.rest - since,
          q.maxDrive * 60 - daily,
          q.night ? 1200 - clock() : Infinity,
          pace ? left / pace : Infinity,
        );
        push("Drive towards " + (via[i]?.name || dest), t, t * pace);
        remain -= t;
        drive += t;
        daily += t;
        since += t;
        left -= t * pace;
      }
      if (via[i]) {
        if (visitStatus(via[i].hours, now, via[i].minutes) === "closed")
          warnings.push("Outside opening hours: " + via[i].name);
        push("Visit " + via[i].name, via[i].minutes);
        if (via[i].minutes >= 20) since = 0;
      } else push("Arrive in " + dest);
    });
  }
  push("Depart " + q.from);
  travel(out, q.to, stops);
  const arrival = now;
  const returnStops = r.returnStops || [];
  if (!q.back && holiday(q) && r.guide) {
    const until = holidayEnd(q, arrival);
    if (until > arrival) push("Stay in " + q.to, (until - arrival) / 60000);
  }
  if (r.home) {
    const target = Date.parse(
      q.back + "T" + (q.returnTime || q.time) + ":00+05:30",
    );
    if (target < now)
      warnings.push("Return departure is too early. Adjust your dates.");
    if (target > now) {
      push("Stay in " + q.to, (target - now) / 60000);
      if (
        target - events.at(-1)!.at >= q.rest * 60000 ||
        target - events.at(-1)!.at >= 20 * 60000
      )
        since = 0;
      if (target - events.at(-1)!.at >= 480 * 60000) daily = 0;
    }
    offset = 0;
    back = true;
    push("Return home");
    travel(r.home, q.from, returnStops);
  }
  const days =
    Math.floor((now + 19800000) / 86400000) -
    Math.floor((start + 19800000) / 86400000) +
    1;
  if (q.mode === "EV" && events.some((e) => e.label.startsWith("Charge")))
    warnings.push(
      "Charging stops use a 15% reserve. Confirm charger location, connector and time.",
    );
  const km = length(out) + (r.home ? length(r.home) : 0),
    energy =
      publicMode || ["Walk", "Bicycle"].includes(q.mode)
        ? 0
        : (km / (ev ? q.range : q.mileage)) * (ev ? q.capacity : 1);
  const nights = events.reduce(
    (n, e) =>
      n +
      (e.label.startsWith("Overnight")
        ? 1
        : e.label.startsWith("Stay in")
          ? Math.floor((e.at + e.minutes * 60000 + 19800000) / 86400000) -
            Math.floor((e.at + 19800000) / 86400000)
          : 0),
    0,
  );
  const city = holiday(q) && r.guide ? cityPlan(q, r, arrival) : undefined;
  if (city) warnings.push(...city.alerts);
  // No additional meal day for a return that finishes before breakfast.
  const mealDays =
    publicMode && q.back && clock() < 300 ? Math.max(1, days - 1) : days;
  const costs = {
    Tickets: publicMode && !q.estimatedRoad ? fare(q) : 0,
    ...(q.estimatedRoad ? { Vehicle: fare(q) } : {}),
    Local: city?.cost || 0,
    Shopping: q.shopping || 0,
    Parking:
      publicMode || ["Walk", "Bicycle"].includes(q.mode) ? 0 : q.parking || 0,
    Activities: q.activities || 0,
    Energy: Math.ceil(energy * q.rate),
    Meals: mealDays * (q.people + q.children) * q.food,
    Rooms: nights * (city?.nightly ?? q.room),
    Tolls: publicMode || ["Walk", "Bicycle"].includes(q.mode) ? 0 : q.tolls,
    Visits: q.fees,
    Other: q.other,
  };
  const subtotal = Object.values(costs).reduce((s, n) => s + n, 0),
    total = Math.ceil((subtotal * (100 + q.buffer)) / 100 - 1e-8);
  if (total > q.budget)
    warnings.unshift(
      "Over budget by ₹" + (total - q.budget).toLocaleString("en-IN"),
    );
  const extra =
      length(out) -
      length(r.base) +
      (r.returnBase && r.home ? length(r.home) - length(r.returnBase) : 0),
    sight = [...stops, ...returnStops].reduce((s, p) => s + p.minutes, 0);
  const extraDrive =
    drivingMinutes(out, q) -
    drivingMinutes(r.base, q) +
    (r.returnBase && r.home
      ? drivingMinutes(r.home, q) - drivingMinutes(r.returnBase, q)
      : 0);
  if (extra > q.detour || extraDrive + sight > q.extra)
    warnings.unshift("Detour exceeds your distance or time limit.");
  if (
    q.must &&
    ![...stops, ...returnStops].some((p) =>
      p.name.toLowerCase().includes(q.must.toLowerCase()),
    )
  )
    warnings.unshift("Requested stop not included: " + q.must);
  if (publicMode)
    warnings.push(
      q.estimatedRoad
        ? "Route unavailable. Travel time and total vehicle costs are your estimates."
        : "User-entered timetable and fares. Verify availability, transfers and check-in.",
    );
  else if (
    !["Walk", "Bicycle"].includes(q.mode) &&
    q.mode !== "Car" &&
    !/motorcycle|motor_scooter/.test(out.source)
  )
    warnings.push("Car road profile. Confirm vehicle access and restrictions.");
  if (stops.length || returnStops.length)
    warnings.push(
      "Verify opening hours, access and entry prices before departure.",
    );
  return {
    events,
    city,
    mealDays,
    arrival,
    elapsed: (now - start) / 60000,
    nights,
    subtotal,
    warnings,
    km,
    energy,
    days,
    costs: { ...costs, Reserve: total - subtotal },
    total,
    drive,
    rest,
    sight,
    extra,
    extraDrive,
    now,
  };
}
export function settle(
  names: string[],
  shares: number[],
  expenses: { paid: string; amount: number }[],
) {
  if (
    !names.length ||
    names.some((n) => !n) ||
    names.length !== shares.length ||
    new Set(names).size !== names.length ||
    shares.some((v) => !Number.isFinite(v) || v < 0) ||
    expenses.some((e) => !names.includes(e.paid))
  )
    return null;
  const balance = names.map((name, i) => ({
    name,
    cents:
      expenses
        .filter((e) => e.paid === name)
        .reduce((s, e) => s + Math.round(e.amount * 100), 0) -
      Math.round(shares[i] * 100),
  }));
  if (balance.reduce((s, b) => s + b.cents, 0) !== 0) return null;
  const moves = [];
  for (const debtor of balance.filter((a) => a.cents < 0))
    for (const creditor of balance.filter((a) => a.cents > 0)) {
      const cents = Math.min(-debtor.cents, creditor.cents);
      if (!cents) continue;
      moves.push({ from: debtor.name, to: creditor.name, amount: cents / 100 });
      debtor.cents += cents;
      creditor.cents -= cents;
    }
  return moves;
}
export const split = (amount: number, n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      Math.floor(Math.round(amount * 100) / n) +
      (i < Math.round(amount * 100) % n ? 1 : 0),
  ).map((v) => v / 100);
