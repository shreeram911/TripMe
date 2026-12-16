import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  initial,
  nearby,
  road,
  length,
  plan,
  type Candidate,
  type Input,
} from "../src/engine.ts";
import {
  direct,
  totals,
  dayGroups,
  optimise,
  alternatives,
  chooseOne,
} from "../src/decisions.ts";
import { places, cities, key } from "../src/data.ts";
import { returnTrip, type Trip } from "../src/model.ts";
const db = JSON.parse(readFileSync("public/roads.json", "utf8"));
const start = cities.Bagalkot,
  end = cities.Goa;
const get = (...pts: number[][]) => road.parse(db[key(pts)]);
const q = {
  ...initial,
  date: "2026-12-16",
  back: "2026-12-31",
  people: 4,
  budget: 70000,
  from: "Bagalkot",
  to: "Goa",
};
const base = get(start, end),
  home = get(end, start);
const waypoint = (name: string, back = false): Candidate => {
  const a = nearby(base.line, places, q).find((a) => a.name === name)!,
    route = back ? get(end, a.xy, start) : get(start, a.xy, end);
  return {
    ...a,
    route,
    add: length(route) - length(back ? home : base),
    delay: 0,
  };
};
const fort = waypoint("Belgaum Fort"),
  jamboti = waypoint("Jamboti"),
  out = get(start, fort.xy, jamboti.xy, end);
const t: Trip = {
  id: "audit",
  q,
  out,
  stops: [fort, jamboti],
  r: { base, home, weather: "", options: [fort, jamboti], warnings: [] },
  packing: [],
  done: [],
  history: [],
  journal: "",
  expenses: [],
};
test("December audit exactly reconciles dates, kilometres, costs and travel time", () => {
  const p = totals(t);
  assert.equal(p.km.toFixed(4), "510.7101");
  assert.equal(p.nights, 15);
  assert.equal(p.days, 16);
  assert.equal(p.total, 61606);
  assert.equal(p.costs.Rooms, 27000);
  assert.equal(p.costs.Meals, 25600);
  assert.equal(p.costs.Energy, 3405);
  assert.equal(p.costs.Reserve, 5601);
  assert.equal(p.drive, 514);
  assert.equal(p.sight, 90);
  assert.equal(p.rest, 60);
  assert.equal(p.arrival, Date.parse("2026-12-16T13:08:00+05:30"));
  assert.equal(p.now, Date.parse("2026-12-31T11:56:00+05:30"));
  assert.equal(p.elapsed, 21896);
  assert.equal(dayGroups(t).length, 16);
  assert.equal(
    dayGroups(t)
      .flatMap((a) => a[1])
      .reduce((s, a) => s + a.minutes, 0),
    p.elapsed,
  );
});
test("direct and alternatives avoid duplicate labels and use same totals", () => {
  const choices = alternatives(t);
  assert(choices.length >= 2);
  assert.equal(choices.flatMap((a) => a.names).length, 6);
  assert.equal(totals(direct(t)).sight, 0);
  assert.equal(totals(direct(t)).costs.Rooms, 27000);
  for (const { trip } of choices) {
    const p = totals(trip);
    assert.equal(
      p.total,
      Object.values(p.costs).reduce((s, n) => s + n, 0),
    );
  }
});
test("visit edits shift outbound arrival independently of fixed return", () => {
  const v = totals({ ...t, stops: [{ ...fort, minutes: 65 }, jamboti] });
  assert.equal(v.arrival - totals(t).arrival, 20 * 60000);
  assert.equal(v.now, totals(t).now);
});
test("return sightseeing uses return geometry without changing outbound", async () => {
  const a = waypoint("Belgaum Fort", true),
    changed = await returnTrip(t, [a]),
    p = totals(changed);
  assert.equal(p.sight, 135);
  assert.equal(p.arrival, totals(t).arrival);
  assert.equal(p.km, length(out) + length(a.route));
  assert.equal(totals(await returnTrip(changed, [])).km, totals(t).km);
});
test("savings proposal leaves original assumptions alone", () => {
  const v = optimise(t, 56000);
  assert(totals(v).total <= 56000);
  assert.equal(t.q.room, 1800);
  assert.equal(t.q.budget, 70000);
});
test("overnight highway journey without stay never charges a hotel", () => {
  const p = plan(
    { ...q, time: "23:00", night: false, back: "" },
    { ...t.r, home: undefined },
    base,
    [],
  );
  assert.equal(p.days, 2);
  assert.equal(p.nights, 0);
  assert.equal(p.costs.Rooms, 0);
});
test("user train fare applies once per person per direction, no fuel", () => {
  const v = direct(t);
  const r = { ...base, legs: [{ km: 0, min: 100 }] };
  const p = plan(
    { ...q, mode: "Train", transitMinutes: 100, fare: 350 },
    { ...v.r, base: r, home: { ...r } },
    r,
    [],
  );
  assert.equal(p.costs.Energy, 0);
  assert.equal(p.costs.Tickets, 2800);
  assert.equal(p.drive, 200);
});
test("reject malformed dates and inconsistent return legs", () => {
  assert.throws(() => totals({ ...t, q: { ...q, date: "2026-02-30" } }));
  assert.throws(() => totals({ ...t, r: { ...t.r, returnStops: [fort] } }));
});
import { requestGoal, savings } from "../src/goals.ts";
test("reduce preserves group cap and offers longest affordable stay", () => {
  const v = { ...t, q: { ...q, budget: 19991 } };
  const goal = requestGoal(v, "reduce");
  assert.equal(goal, 19991);
  assert.equal(requestGoal(v, "reduce by ₹2,000"), 59606);
  assert.equal(requestGoal(v, "reduce to 20k"), 20000);
  assert.equal(requestGoal(v, "save 10%"), 55445);
  const choices = savings(v, goal);
  const shorter = choices.find((c) => c.label === "Return earlier")!.trip;
  assert.equal(shorter.q.budget, goal);
  assert.equal(shorter.q.room, q.room);
  assert.equal(shorter.q.food, q.food);
  assert.equal(v.q.back, "2026-12-31");
  assert(totals(shorter).total <= goal);
  const later = new Date(Date.parse(shorter.q.back) + 86400000)
    .toISOString()
    .slice(0, 10);
  assert(totals({ ...shorter, q: { ...shorter.q, back: later } }).total > goal);
  assert(!totals(shorter).warnings.some((s) => s.includes("too early")));
  assert.equal(savings(v, 100000).length, 0);
});
test("detour limit uses the same rounded leg times as itinerary", () => {
  const p = totals(t);
  const extra = p.drive - totals(direct(t)).drive + p.sight;
  for (const delta of [-1, 0])
    assert.equal(
      totals({ ...t, q: { ...q, extra: extra + delta } }).warnings.some((s) =>
        s.includes("Detour exceeds"),
      ),
      delta < 0,
    );
});
import { journey, directions } from "../src/journey.ts";
test("Road legs A to B to E to Z exclude unselected options and recalculate on removal", () => {
  const roadTrip = {
    ...t,
    q: { ...q, back: "" },
    r: { ...t.r, home: undefined },
  };
  const legs = journey(roadTrip);
  assert.deepEqual(
    legs.map((v) => v.to.name),
    ["Belgaum Fort", "Jamboti", "Goa"],
  );
  assert.equal(legs.length, 3);
  for (const [i, m] of legs.entries()) {
    const u = new URL(directions(m));
    assert.equal(u.searchParams.get("travelmode"), "driving");
    if (i > 0)
      assert.equal(
        u.searchParams.get("origin"),
        new URL(directions(legs[i - 1])).searchParams.get("destination"),
      );
  }
  const edited = chooseOne(roadTrip, fort);
  assert.equal(journey(edited).length, 2);
  assert.notEqual(
    totals(edited).drive + totals(edited).sight,
    totals(roadTrip).drive + totals(roadTrip).sight,
  );
  assert.equal(
    totals(edited).costs.Energy,
    Math.ceil((totals(edited).km / q.mileage) * q.rate),
  );
});
