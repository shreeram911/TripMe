import { settle } from "../src/engine.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  visitStatus,
  initial,
  road,
  plan,
  nearby,
  split,
  validate,
} from "../src/engine.ts";
import { places } from "../src/data.ts";
import { readFileSync } from "node:fs";
const roads = JSON.parse(readFileSync("public/roads.json", "utf8"));
const [base, home, fort] = Object.values(roads).map((r) => road.parse(r));
const r = { base, home, options: [], weather: "", warnings: [] };
const q = {
  ...initial,
  from: "Bagalkot",
  to: "Goa",
  date: "2027-01-01",
  back: "2027-01-03",
};
test("independent return legs, allowance and reserve", () => {
  const p = plan(q, r, base, []);
  assert.ok(Math.abs(p.km - 510.3744) < 1e-8);
  assert.equal(p.costs.Energy, 3403);
  assert.equal(p.total, Math.ceil((3403 + 2400 + 3600) * 1.1));
  assert.equal(p.days, 3);
  assert.equal(p.events.at(-1)?.label, "Arrive in Bagalkot");
});
test("road detour differs from corridor distance", () => {
  const a = nearby(base.line, places, q).find(
    (a) => a.name === "Belgaum Fort",
  )!;
  const p = plan(q, r, fort, [{ ...a, add: 0, delay: 0, route: fort }]);
  assert.equal(+p.extra.toFixed(4), 0.3357);
  assert.equal(p.sight, 45);
});
test("invalid inputs", () => {
  for (const v of [
    { mileage: 0 },
    { from: "goa" },
    { back: "2026-01-01" },
    { people: 0 },
  ])
    assert.throws(() => validate({ ...q, ...v }));
});
test("EV charging, insufficient budget, impossible return", () => {
  const p = plan({ ...q, mode: "EV", budget: 10, back: q.date }, r, base, []);
  assert(p.events.some((e) => e.label.startsWith("Charge")));
  assert.ok(p.warnings.some((w) => w.includes("Over budget")));
  assert.ok(p.warnings.some((w) => w.includes("too early")));
  assert.ok(p.warnings.some((w) => w.includes("profile")));
});
test("custom settlement conserves money", () => {
  assert.deepEqual(settle(["A", "B"], [10, 20], [{ paid: "A", amount: 30 }]), [
    { from: "B", to: "A", amount: 20 },
  ]);
  assert.equal(settle(["A"], [2], []), null);
});
test("paise conservation", () =>
  assert.deepEqual(split(100, 3), [33.34, 33.33, 33.33]));
test("IST opening window includes full visit", () => {
  const at = Date.parse("2027-01-01T10:00:00+05:30");
  assert.equal(visitStatus("09:00-10:15", at, 45), "closed");
  assert.equal(visitStatus("24/7", at, 60), "open");
  assert.equal(visitStatus("Mo-Fr", at, 60), "unknown");
});
test("schema rejects corrupt road", () =>
  assert(!road.safeParse({ ...base, line: [[1000, 1]] }).success));
