import { type Trip } from "./model.ts";
import { type Site, type Move, fare } from "./holiday.ts";
import { plan, transit } from "./engine.ts";
export const mapsMode = (mode: string) =>
  mode === "Walk"
    ? "walking"
    : mode === "Bicycle"
      ? "bicycling"
      : /Motorcycle|Scooter/.test(mode)
        ? "two-wheeler"
        : /Train|Bus|Metro|bus|Flight/.test(mode)
          ? "transit"
          : "driving";
const value = (a: Site) =>
  a.xy.length === 2 ? [a.xy[1], a.xy[0]].join(",") : a.name;
export function directions(m: Move, current = false) {
  const params = new URLSearchParams({
    api: "1",
    destination: value(m.to),
    travelmode: mapsMode(m.mode),
  });
  if (current) params.set("dir_action", "navigate");
  else params.set("origin", value(m.from));
  return "https://www.google.com/maps/dir/?" + params;
}
export const view = (a: Site) =>
  "https://www.google.com/maps/search/?" +
  new URLSearchParams({ api: "1", query: value(a) });
export function journey(t: Trip) {
  const { q, r } = t,
    p = plan(q, r, t.out, t.stops);
  const origin: Site = {
    name: q.boarding ? q.boarding + ", " + q.from : q.from,
    kind: "Terminal",
    xy: q.boarding ? [] : r.base.line[0],
  };
  const dest = p.city?.terminal || {
    name: q.to,
    kind: "Terminal",
    xy: r.base.line.at(-1)!,
  };
  const moves: Move[] = [];
  for (const back of [false, true]) {
    const road = back ? r.home : t.out;
    if (!road) continue;
    const stops = back ? r.returnStops || [] : t.stops;
    let from = back ? p.city?.departure || dest : origin;
    for (const [i, to] of [...stops, back ? origin : dest].entries()) {
      const leg = road.legs[i],
        e = p.events.find(
          (a) =>
            a.back === back &&
            (a.label === "Visit " + to.name ||
              (i === stops.length && a.label.startsWith("Arrive in "))),
        );
      const minutes = transit(q)
        ? back
          ? q.returnMinutes || q.transitMinutes!
          : q.transitMinutes!
        : Math.ceil(Math.max(leg.min, (leg.km / q.speed) * 60));
      moves.push({
        from,
        to,
        mode: q.mode,
        at: (e?.at || p.arrival) - minutes * 60000,
        minutes,
        visit:
          to.minutes ||
          (!back &&
          ["Quick getaway", "Multi-destination"].includes(q.purpose || "")
            ? 60
            : 0),
        cost: ["Walk", "Bicycle"].includes(q.mode)
          ? 0
          : transit(q)
            ? fare(q) / (r.home ? 2 : 1)
            : Math.ceil(
                leg.km *
                  (q.mode === "EV" ? q.capacity / q.range : 1 / q.mileage) *
                  q.rate,
              ),
        distance: transit(q) ? undefined : leg.km,
        label: back ? "Return" : "Outbound",
        id: (back ? "back" : "out") + to.name,
        day:
          1 +
          Math.floor(((e?.at || p.arrival) + 19800000) / 86400000) -
          Math.floor((p.events[0].at + 19800000) / 86400000),
      });
      from = to;
    }
    if (!back && p.city) {
      const offset =
        Math.floor((p.arrival + 19800000) / 86400000) -
        Math.floor((p.events[0].at + 19800000) / 86400000);
      moves.push(...p.city.moves.map((m) => ({ ...m, day: m.day + offset })));
    }
  }
  return moves;
}
export type Progress = {
  done: string[];
  skipped: string[];
  arrived?: string;
  started?: number;
  active: boolean;
};
export const fresh: Progress = { done: [], skipped: [], active: false };
export const outstanding = (moves: Move[], p: Progress) =>
  moves.filter((a) => !p.done.includes(a.id) && !p.skipped.includes(a.id));
