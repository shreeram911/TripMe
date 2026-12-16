import fs from "node:fs";
import sharp from "sharp";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const request = async (url) => {
  await sleep(1250);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "TripMe/2.0 (local preview; educational itinerary planner)",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error(String(res.status));
  return res;
};
let db = JSON.parse(fs.readFileSync("public/roads.json"));
const pairs = [
  [
    "75.697,16.18",
    "73.83,15.49",
    [
      "74.522,15.858",
      "74.383,15.708",
      "74.78,16.19",
      "74.5213889,15.8580556",
      "74.252,15.439",
    ],
  ],
  [
    "77.5946,12.9716",
    "76.6394,12.2958",
    ["76.679,12.425", "76.656,12.424", "77.21,12.65"],
  ],
  ["77.5946,12.9716", "75.738,12.424", ["75.9375,12.4458", "75.72,12.455"]],
  ["77.5946,12.9716", "76.46,15.335", ["76.397,14.216"]],
];
for (const [a, b, via] of pairs) {
  for (const p of via)
    for (const k of [
      [a, p, b],
      [b, p, a],
    ].map((x) => x.join(";"))) {
      if (db[k]) continue;
      try {
        const r = (
          await (
            await request(
              "https://router.project-osrm.org/route/v1/driving/" +
                k +
                "?geometries=geojson&overview=simplified",
            )
          ).json()
        ).routes[0];
        db[k] = {
          legs: r.legs.map((l) => ({
            km: l.distance / 1000,
            min: l.duration / 60,
          })),
          line: r.geometry.coordinates.map((p) => p.map((v) => +v.toFixed(4))),
          at: new Date().toISOString(),
          source: "OSRM · saved road data",
        };
        fs.writeFileSync("public/roads.json", JSON.stringify(db));
        console.log(k, r.distance);
      } catch (e) {
        console.log(k, e.message);
      }
    }
}
