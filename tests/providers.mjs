// Opt-in checks. Run only against an authorised endpoint or for a single local evaluation.
import assert from "node:assert/strict";
const url = process.env.TRIPME_URL || "http://127.0.0.1:4173/";
const bag = [75.697, 16.18],
  bengaluru = [77.5946, 12.9716],
  pune = [73.856, 18.52],
  local = [73.865, 18.522];
async function post(body) {
  const response = await fetch(new URL("api/travel", url), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json();
}
for (const [name, pts, costing] of [
  ["Bagalkot to Bengaluru", [bag, bengaluru], "auto"],
  ["Bagalkot to Pune", [bag, pune], "motorcycle"],
  [
    "Chennai to Mangaluru",
    [
      [80.2707, 13.0827],
      [74.856, 12.9141],
    ],
    "auto",
  ],
  [
    "Two intermediate stops",
    [bag, [75.68, 15.92], [75.81, 15.95], bengaluru],
    "auto",
  ],
  ...["motor_scooter", "pedestrian", "bicycle"].map((c) => [
    "Central Pune",
    [pune, local],
    c,
  ]),
]) {
  try {
    const route = await post({ type: "route", pts, costing, navigation: true });
    assert.equal(route.legs.length, pts.length - 1);
    assert(
      route.turns.length &&
        route.line.length > pts.length &&
        route.turns.every((t) => route.line[t.at]),
    );
    console.log(
      JSON.stringify({
        name,
        source: route.source,
        points: route.line.length,
        turns: route.turns.length,
        legs: route.legs,
        at: route.at,
      }),
    );
  } catch (e) {
    console.error(name, costing, e.message);
    process.exitCode = 1;
  }
}
for (const data of [
  { type: "photon", name: "Bagalkot" },
  { type: "reverse", xy: pune },
  { type: "services", xy: pune },
]) {
  try {
    const rows = await post(data);
    console.log(
      data.type,
      rows.length,
      data.type === "services"
        ? [...new Set(rows.map((a) => a.kind))]
        : rows[0],
    );
    assert(rows.length);
  } catch (e) {
    console.error(data.type, e.message);
    process.exitCode = 1;
  }
}
