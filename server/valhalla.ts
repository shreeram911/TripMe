import { decode6 } from "../src/navigation.ts";
import { road } from "../src/engine.ts";
import { km } from "../src/holiday.ts";
let next = 0;
export async function routeValhalla(
  pts: number[][],
  costing: string,
  alternates = 0,
) {
  const base = process.env.VALHALLA_BASE_URL?.replace(/\/$/, "");
  if (!base) throw Error("Valhalla not configured");
  if (base.includes("openstreetmap.de")) {
    const slot = Math.max(Date.now(), next);
    if (slot > Date.now() + 4000) throw Error("Busy");
    next = slot + 1300;
    await new Promise((r) => setTimeout(r, Math.max(0, slot - Date.now())));
  }
  const req = {
    locations: pts.map(([lon, lat]) => ({ lon, lat, type: "break" })),
    costing,
    units: "kilometers",
    language: "en-US",
    shape_format: "polyline6",
    alternates: pts.length === 2 ? alternates : 0,
  };
  const r = await fetch(base + "/route", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Client-Id": "TripMe-local-preview",
      "User-Agent": "TripMe/2.0",
    },
    body: JSON.stringify(req),
    signal: AbortSignal.timeout(16000),
    redirect: "error",
  });
  if (!r.ok) throw Error("Valhalla " + r.status);
  const data = await r.json();
  function parse(trip: any) {
    if (trip.units !== "kilometers" || trip.legs.length !== pts.length - 1)
      throw Error("Invalid trip");
    const line: number[][] = [],
      turns = [] as {
        at: number;
        text: string;
        street: string;
        seconds: number;
      }[];
    const legs = trip.legs.map((leg: any, i: number) => {
      const shape = decode6(leg.shape),
        start = Math.max(0, line.length - 1);
      if (
        km(shape[0], pts[i]) > 1.5 ||
        km(shape.at(-1)!, pts[i + 1]) > 1.5 ||
        !leg.summary.length ||
        !leg.summary.time
      )
        throw Error("Unmatched waypoint");
      if (i && km(line.at(-1)!, shape[0]) > 0.03)
        throw Error("Disconnected legs");
      for (const pt of shape.slice(i ? 1 : 0)) line.push(pt);
      for (const m of leg.maneuvers || []) {
        if (
          !Number.isInteger(m.begin_shape_index) ||
          !shape[m.begin_shape_index] ||
          !m.instruction
        )
          throw Error("Invalid maneuver");
        turns.push({
          at: start + m.begin_shape_index,
          text: m.instruction,
          street: m.street_names?.join(" · ") || "",
          seconds: m.time || 0,
        });
      }
      return { km: leg.summary.length, min: leg.summary.time / 60 };
    });
    return road.parse({
      source: "Valhalla · " + costing,
      at: new Date().toISOString(),
      line,
      legs,
      turns,
    });
  }
  const primary = parse(data.trip);
  return {
    ...primary,
    alternatives: (data.alternates || []).map((a: any) => parse(a.trip)),
  };
}
