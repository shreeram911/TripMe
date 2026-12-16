import { profileFor } from "./navigation.ts";
import {
  type Candidate,
  type Research,
  type Road,
  type Input,
  plan,
  road,
} from "./engine.ts";
import { cities, key } from "./data.ts";
export type Trip = {
  locked?: string[];
  id: string;
  q: Input;
  r: Research;
  out: Road;
  stops: Candidate[];
  expenses: { title: string; amount: number; paid: string }[];
  packing: string[];
  done: string[];
  group?: { names: string[]; shares: number[] };
  journal: string;
  history: string[];
};
export const money = (n: number) =>
  n.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
export const time = (t: number) =>
  new Date(t).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export const hours = (v: number) =>
  (v < 0 ? "−" : "") +
  (Math.abs(v) >= 1440
    ? Math.floor(Math.round(Math.abs(v)) / 1440) + "d "
    : "") +
  (Math.abs(v) >= 60
    ? Math.floor((Math.round(Math.abs(v)) % 1440) / 60) + "h "
    : "") +
  (Math.round(Math.abs(v)) % 60) +
  "m";
export function load<T>(key: string, def: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? def;
  } catch {
    return def;
  }
}
export function persist(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    alert("Device storage full. Export your trip before leaving.");
  }
}
export async function returnTrip(t: Trip, stops: Candidate[]) {
  const base = t.r.returnBase || t.r.home;
  if (!base) throw Error("Add a return date first.");
  const reversed = {
    ...t,
    q: { ...t.q, from: t.q.to, to: t.q.from, back: "" },
    r: {
      ...t.r,
      base,
      home: undefined,
      returnBase: undefined,
      returnStops: [],
    },
  };
  const home = (await change(reversed, stops)).out;
  const r = { ...t.r, returnBase: base, home, returnStops: stops };
  plan(t.q, r, t.out, t.stops);
  return { ...t, r };
}
export async function change(t: Trip, stops: Candidate[], q = t.q) {
  let out = stops[0]?.route || t.r.base;
  if (stops.length > 1) {
    const pts = [
      q.originMatch?.xy || t.r.base.line[0],
      ...stops.map((p) => p.xy),
      q.targetMatch?.xy || t.r.base.line.at(-1)!,
    ];
    const saved = await fetch("/roads.json")
      .then((r) => r.json())
      .catch(() => ({}));
    try {
      out = road.parse(
        await fetch("/api/travel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "route",
            pts,
            costing: profileFor(q.mode),
          }),
        }).then((r) => r.json()),
      );
    } catch (e) {
      if (profileFor(q.mode) !== "auto" || !saved[key(pts)]) throw e;
      out = road.parse(saved[key(pts)]);
    }
  }
  plan(q, t.r, out, stops);
  return { ...t, q, stops, out };
}
export function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: name.endsWith("ics") ? "text/calendar" : "text/plain",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function calendar(t: Trip) {
  const fmt = (at: number) =>
    new Date(at).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  download(
    "TripMe.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TripMe//IN//EN",
      ...[
        ...plan(t.q, t.r, t.out, t.stops).events.filter(
          (e) =>
            !e.label.startsWith("Stay in") ||
            !t.r.guide ||
            !plan(t.q, t.r, t.out, t.stops).city,
        ),
        ...(plan(t.q, t.r, t.out, t.stops).city?.moves || []).map((m) => ({
          label: m.label + " · " + m.to.name,
          at: m.at,
          minutes: m.minutes + m.visit,
        })),
      ].flatMap((e, i) => [
        "BEGIN:VEVENT",
        "UID:" + t.id + i + "@tripme",
        "DTSTAMP:" + fmt(Date.now()),
        "DTSTART:" + fmt(e.at),
        "DTEND:" + fmt(e.at + Math.max(1, e.minutes) * 60000),
        "SUMMARY:" + e.label.replace(/[\r\n,;\\]/g, " "),
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ].join("\r\n"),
  );
}
export const mapLink = (place: string) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(place);
