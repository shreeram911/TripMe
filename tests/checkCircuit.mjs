import { circuit } from "../src/circuit.ts";
import { plan } from "../src/engine.ts";
import { cities } from "../src/data.ts";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const rows = JSON.parse(readFileSync("public/regions.json", "utf8"));
const f = globalThis.fetch;
globalThis.fetch = (url, opts) =>
  f(new URL(url, "http://127.0.0.1:4173"), opts);
const t = await circuit(
  { name: "Bagalkot", kind: "Town", xy: cities.Bagalkot },
  rows.filter((a) => ["Pattadakal", "Hampi"].includes(a.name)),
  "2027-01-08",
  "16:00",
  10000,
  2880,
  false,
  new AbortController().signal,
);
const p = plan(t.q, t.r, t.out, t.stops);
console.log(p.days, p.km, p.total, t.out.source, t.q.to);
assert(p.days <= 2 && p.total <= 10000 && t.out.legs.length === 2);
