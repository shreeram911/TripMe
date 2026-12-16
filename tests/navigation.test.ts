import test from "node:test";
import assert from "node:assert/strict";
import {
  decode6,
  profileFor,
  distances,
  snap,
  validFix,
  deviation,
  bearing,
} from "../src/navigation.ts";
import { category, sight } from "../src/holiday.ts";
import { researchPlaces } from "../server/research.ts";
test("Polyline6 order, truncation, profiles and unsupported transit", () => {
  assert.deepEqual(decode6("ACAC"), [
    [0.000002, 0.000001],
    [0.000004, 0.000002],
  ]);
  assert.throws(() => decode6("ACAC_"));
  assert.deepEqual(
    [
      "Car",
      "Motorcycle",
      "Scooter",
      "Walk",
      "Bicycle",
      "Train",
      "Bus",
      "Metro",
      "Flight",
    ].map(profileFor),
    [
      "auto",
      "motorcycle",
      "motor_scooter",
      "pedestrian",
      "bicycle",
      "",
      "",
      "",
      "",
    ],
  );
});
test("GPS accuracy, stale fixes, bearing, projection and cooldown", () => {
  assert(!validFix(100, 30000, 30000));
  assert(!validFix(10, 1, 30000));
  assert(validFix(8, 30000, 30000));
  const line = [
      [75, 16],
      [75.01, 16],
      [75.02, 16],
    ],
    d = distances(line);
  assert.equal(bearing(line[0], line[1]), 90);
  const match = snap(line, d, [75.015, 16.0001]);
  assert(match.offset < 0.012 && Math.abs(match.along / d[2] - 0.75) < 0.001);
  let failures = 0;
  for (let i = 1; i <= 3; i++) {
    const result = deviation(0.12, 10, failures, 0, 30000);
    assert.equal(result.reroute, i === 3);
    failures = result.misses;
  }
  assert(!deviation(0.13, 10, 4, 15000, 30000).reroute);
  assert.equal(deviation(0.02, 10, 3, 0, 30000).misses, 0);
});
test("Overpass facility types remain separate from attractions", () => {
  for (const kind of [
    "fuel",
    "charging_station",
    "restaurant",
    "hotel",
    "cafe",
    "parking",
    "hospital",
    "toilets",
    "rest_area",
  ])
    assert(!sight({ name: "Test", kind: category(kind), xy: [75, 16] }));
  assert.equal(category("waterfall"), "Waterfall");
});
test("Trip AI requires a cited Responses result and web search", async () => {
  const prev = globalThis.fetch,
    key = process.env.OPENAI_API_KEY;
  try {
    process.env.OPENAI_API_KEY = "fixture";
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), "https://api.openai.com/v1/responses");
      const body = JSON.parse(String(init!.body));
      assert.equal(body.tools[0].type, "web_search");
      return Response.json({
        object: "response",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Fixture",
                annotations: [
                  {
                    type: "url_citation",
                    url: "https://example.org",
                    title: "Example",
                    start_index: 0,
                    end_index: 7,
                  },
                ],
              },
            ],
          },
        ],
      });
    };
    const result = await researchPlaces({ destination: "Fixture" });
    assert.equal(result.citations[0].title, "Example");
  } finally {
    globalThis.fetch = prev;
    if (key) process.env.OPENAI_API_KEY = key;
    else delete process.env.OPENAI_API_KEY;
  }
});
