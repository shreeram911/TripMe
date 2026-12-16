import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  directions,
  journey,
  fresh,
  outstanding,
  mapsMode,
} from "../src/journey.ts";
import { initial, plan, type Road, type Input } from "../src/engine.ts";
import { order, circuit, samplingSites } from "../src/circuit.ts";
import { fare, km, type Site } from "../src/holiday.ts";
import { cities } from "../src/data.ts";
import type { Trip } from "../src/model.ts";
const q: Input = {
  ...initial,
  date: "2027-01-08",
  time: "05:00",
  back: "2027-01-10",
  returnTime: "21:00",
  to: "Pune",
  from: "Bagalkot",
  mode: "Bus",
  transitMinutes: 360,
  fare: 2000,
  groupFare: true,
  roundFare: true,
  tolls: 500,
  parking: 200,
};
const base: Road = {
  line: [
    [75.697, 16.18],
    [73.856, 18.52],
  ],
  legs: [{ km: 0, min: 360 }],
  source: "Timetable",
  at: "",
};
const guide: Site[] = JSON.parse(
  readFileSync("public/directory.json", "utf8"),
).filter((a: Site) => km(a.xy, cities.Pune) < 28);
const t: Trip = {
  id: "p",
  q,
  r: {
    guide,
    base,
    home: { ...base, line: [...base.line].reverse() },
    options: [],
    weather: "",
    warnings: [],
  },
  out: base,
  stops: [],
  packing: [],
  expenses: [],
  history: [],
  journal: "",
  done: [],
};
test("A. Passenger fares and three local days remain independent of road geometry", () => {
  assert.deepEqual(
    [true, false].flatMap((groupFare) =>
      [true, false].map((roundFare) => fare({ ...q, groupFare, roundFare })),
    ),
    [2000, 4000, 4000, 8000],
  );
  const p = plan(q, t.r, base, []);
  assert.equal(p.costs.Tickets, 2000);
  assert.equal(p.costs.Tolls + p.costs.Energy + p.costs.Parking, 0);
  assert.equal(p.nights, 2);
  assert.equal(p.mealDays, 3);
  assert.equal(p.costs.Meals, 2400);
  assert.equal(p.km, 0);
  assert.equal(new Set(p.city!.moves.map((m) => m.day)).size, 3);
  assert.equal(p.city!.moves[0].at, p.arrival);
  assert(p.city!.moves.some((m) => m.to.kind === "Food"));
  assert(p.city!.moves.some((m) => m.to.kind === "Stay"));
  assert(p.city!.moves.some((m) => m.label === "Morning"));
  assert(
    p.city!.moves.at(-1)!.at + p.city!.moves.at(-1)!.minutes * 60000 <=
      Date.parse(q.back + "T20:00:00+05:30"),
  );
  assert.equal(
    p.total,
    Object.values(p.costs).reduce((s, a) => s + a, 0),
  );
  assert.equal(
    p.city!.moves.reduce((s, m) => s + m.cost, 0),
    p.costs.Local,
  );
});
test("B. Only selected road stops get Google Maps legs", () => {
  const moves = journey(t);
  assert.equal(moves.at(-1)!.to.name, "Bagalkot");
  for (const m of moves) {
    const url = new URL(directions(m)),
      current = new URL(directions(m, true));
    assert.equal(url.origin, "https://www.google.com");
    assert.equal(
      url.searchParams.get("destination"),
      [...m.to.xy].reverse().join(),
    );
    assert.equal(
      url.searchParams.get("origin"),
      [...m.from.xy].reverse().join(),
    );
    assert(!current.searchParams.has("origin"));
    assert.equal(current.searchParams.get("dir_action"), "navigate");
  }
  assert.deepEqual(
    ["Walk", "Bicycle", "Motorcycle", "Metro", "Taxi"].map(mapsMode),
    ["walking", "bicycling", "two-wheeler", "transit", "driving"],
  );
});
test("C/D. District coverage, circuit order and local facts", () => {
  const rows: Site[] = JSON.parse(readFileSync("public/regions.json", "utf8"));
  assert.equal(new Set(rows.map((v) => v.area)).size, 31);
  const district = rows.filter((v) => v.area === "Bagalkote");
  assert(district.length >= 8);
  const centers = samplingSites(district);
  assert.equal(centers.length, 3);
  for (const [i, c] of centers.entries())
    assert(centers.slice(0, i).every((a) => km(a.xy, c.xy) > 18));
  const sorted = order(cities.Bagalkot, district);
  assert.equal(
    km(sorted[0].xy, cities.Bagalkot),
    Math.min(...district.map((a) => km(a.xy, cities.Bagalkot))),
  );
  assert(guide.some((a) => a.description && a.article));
});
test("E. Round-trip window includes the return, visit and actual budget", async () => {
  const prev = globalThis.fetch;
  globalThis.fetch = async (_, init) => {
    const pts = JSON.parse(String(init!.body)).pts;
    return Response.json({ ...base, line: pts, legs: [{ km: 30, min: 45 }] });
  };
  try {
    const run = (minutes: number, budget: number) =>
      circuit(
        { name: q.from, kind: "Town", xy: cities.Bagalkot },
        [guide[0]],
        q.date,
        "14:00",
        budget,
        minutes,
        true,
        new AbortController().signal,
      );
    const trip = await run(180, 1000);
    assert.equal(plan(trip.q, trip.r, trip.out, []).elapsed, 150);
    await assert.rejects(run(149, 1000));
    await assert.rejects(run(180, 100));
  } finally {
    globalThis.fetch = prev;
  }
});
test("G. Progress restores after serialisation and never advances on arrival alone", () => {
  const moves = journey(t),
    p = { ...fresh, arrived: moves[0].id, active: true };
  assert.equal(outstanding(moves, p)[0].id, moves[0].id);
  const saved = JSON.stringify({
    ...p,
    done: [moves[0].id],
    skipped: [moves[1].id],
  });
  assert.equal(outstanding(moves, JSON.parse(saved))[0].id, moves[2].id);
});
test("One-way stays start on arrival day and include all room nights", () => {
  const input = { ...q, back: "", holidayDays: 3, time: "23:30" };
  const r = { ...t.r, home: undefined };
  const p = plan(input, r, base, []);
  assert.equal(p.nights, 2);
  assert.equal(p.mealDays, 4);
  assert.equal(p.city!.moves.at(-1)!.day, 3);
  assert.equal(journey({ ...t, q: input, r })[1].day, 2);
  assert.throws(() => plan({ ...input, holidayDays: 9999 }, r, base, []));
});
test("Room capacity and separate airport transfer affect the holiday", () => {
  const hotel = guide.find((a) => a.kind === "Stay")!.name;
  const input = {
    ...q,
    hotel,
    people: 3,
    roomQuotes: ["950|2|" + hotel],
    terminal: "Swargate ST Stand",
    departureTerminal: "Pune Airport",
    checkin: "14:00",
    bufferMinutes: 120,
  };
  const p = plan(input, t.r, base, []),
    legs = journey({ ...t, q: input });
  assert.equal(p.costs.Rooms, 3800);
  assert.equal(legs[0].to.name, input.terminal);
  assert.equal(legs.at(-1)!.from.name, input.departureTerminal);
  assert.equal(legs.at(-2)!.to.name, input.departureTerminal);
  assert(
    legs.at(-2)!.at + legs.at(-2)!.minutes * 60000 <=
      Date.parse(q.back + "T19:00:00+05:30"),
  );
});
test("Manual road allowance is charged once, independent of driver costs", () => {
  const input = {
    ...q,
    mode: "Car",
    estimatedRoad: true,
    purpose: "Destination holiday",
  };
  const p = plan(input, t.r, base, []);
  assert.equal(p.costs.Vehicle, 2000);
  assert.equal(
    p.costs.Tickets + p.costs.Energy + p.costs.Parking + p.costs.Tolls,
    0,
  );
  assert.equal(p.nights, 2);
});
