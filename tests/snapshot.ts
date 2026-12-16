import { cities, places, key, routeSchemaURL } from "../src/data.ts";
import { writeFileSync } from "node:fs";
const db: Record<string, unknown> = {};
for (const [a, b, stops] of [
  ["Bagalkot", "Goa", [1, 2]],
  ["Bengaluru", "Mysuru", [7, 8]],
  ["Bengaluru", "Coorg", [11]],
  ["Bengaluru", "Hampi", [12]],
  ["Bengaluru", "Goa", []],
] as const) {
  const x = cities[a],
    y = cities[b];
  for (const pts of [
    [x, y],
    [y, x],
    ...stops.map((i) => [x, places[i].xy, y]),
    ...(stops.length > 1
      ? [
          [x, ...stops.map((i) => places[i].xy), y],
          [x, ...stops.map((i) => places[i].xy).reverse(), y],
        ]
      : []),
  ]) {
    await new Promise((r) => setTimeout(r, 1600));
    try {
      const res = await fetch(
        routeSchemaURL +
          "/route/v1/driving/" +
          key(pts) +
          "?geometries=geojson&overview=simplified",
        { signal: AbortSignal.timeout(12000) },
      );
      const r = (await res.json()).routes[0];
      db[key(pts)] = {
        legs: r.legs.map((l: any) => ({
          km: l.distance / 1000,
          min: l.duration / 60,
        })),
        line: r.geometry.coordinates.map((p: number[]) =>
          p.map((v) => +v.toFixed(4)),
        ),
        at: new Date().toISOString(),
        source: "OSRM · saved road data",
      };
      writeFileSync("public/roads.json", JSON.stringify(db));
      console.log(a, b, r.distance);
    } catch {
      console.log("missing", key(pts));
    }
  }
}
