import { circuit } from "../src/circuit.ts";
import { cities } from "../src/data.ts";
import { initial, plan, research } from "../src/engine.ts";
import { readFileSync } from "node:fs";
import { km } from "../src/holiday.ts";
const request = globalThis.fetch;
globalThis.fetch = (url, opts) =>
  request(new URL(String(url), "http://127.0.0.1:4173"), opts);
const signal = new AbortController().signal;
const q = {
  ...initial,
  from: "Bagalkot",
  to: "Pune",
  date: "2027-01-08",
  back: "2027-01-10",
  returnTime: "21:00",
  time: "05:00",
  mode: "Bus",
  transitMinutes: 360,
  groupFare: true,
  roundFare: true,
  fare: 2000,
  localMode: "Taxi",
  interests: ["Heritage"],
};
const r = await research(q, signal, console.log);
const p = plan(q, r, r.base, []);
console.log(r.coverage, r.guide?.length, p.costs, p.warnings);
const moves = p.city!.moves.filter((a) => a.day === 2 && a.distance);
console.log(moves.map((a) => a.to.name));
const pts = [moves[0].from.xy, ...moves.slice(0, 7).map((a) => a.to.xy)];
const res = await fetch("/api/travel", {
  method: "POST",
  body: JSON.stringify({ type: "route", pts }),
  headers: { "Content-Type": "application/json" },
});
const v = await res.json();
console.log(res.status, v.source, v.legs?.length, v.line?.length);
const origin = { name: "Bagalkot", kind: "Start", xy: cities.Bagalkot };
const rows = JSON.parse(readFileSync("public/regions.json", "utf8"))
  .filter((a: any) => a.area === "Bagalkote")
  .sort((a: any, b: any) => km(a.xy, origin.xy) - km(b.xy, origin.xy));
console.log(rows.map((a: any) => [a.name, km(origin.xy, a.xy).toFixed(1)]));
const t = await circuit(
  origin,
  rows.slice(0, 1),
  q.date,
  "14:00",
  1000,
  180,
  true,
  signal,
);
const g = plan(t.q, t.r, t.out, t.stops);
console.log("Getaway", t.q.to, g.km, g.elapsed, g.total);
