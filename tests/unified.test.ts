import test from "node:test";
import assert from "node:assert/strict";
import { plan, initial } from "../src/engine.ts";
test("Bagalkot travel includes detour once and reserve once", () => {
  const q = { ...initial, from: "Bagalkot", to: "Hampi", date: "2026-12-16" };
  const base = {
    legs: [{ km: 163.7, min: 280 }],
    line: [
      [75.697, 16.18],
      [76.46, 15.335],
    ] as [number, number][],
    at: q.date,
    source: "fixture",
  };
  const out = {
    ...base,
    legs: [
      { km: 158, min: 271 },
      { km: 5.8, min: 11 },
    ],
  };
  const stop = {
    name: "Ananthasayana Temple",
    xy: [76.43, 15.31],
    kind: "Temple",
    minutes: 45,
    hours: "",
    d: 0,
    index: 1,
    delay: 2,
    add: 0.1,
    route: out,
  };
  const p = plan(q, { base, options: [stop], warnings: [], weather: "" }, out, [
    stop,
  ]);
  assert.deepEqual(
    [p.drive, p.sight, p.rest, p.extraDrive, p.elapsed],
    [282, 45, 40, 2, 367],
  );
  assert.equal(p.arrival, Date.parse("2026-12-16T13:07:00+05:30"));
  assert.equal(p.total, 2082);
  assert.equal(q.budget - p.total, 9918);
  assert.equal(p.costs.Energy, 1092);
});

import { organicRoute } from "../src/organic.ts";
test("Organic Maps orders parameters, flips longitude and encodes names", () => {
  assert.equal(
    organicRoute([75, 16], [77, 15], "A & B", "Car"),
    "om://route?sll=16,75&saddr=GPS&dll=15,77&daddr=A%20%26%20B&type=vehicle",
  );
  assert.throws(() => organicRoute([0, 91], [0, 12], "", "Car"));
});
