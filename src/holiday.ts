import { z } from "zod";
import type { Input, Research } from "./engine.ts";
export const listing = z.object({
  name: z.string().min(1).max(240),
  kind: z.string(),
  xy: z.array(z.number()).length(2),
  source: z.url({ protocol: /^https$/ }).optional(),
  checked: z.string().optional(),
  area: z.string().optional(),
  hours: z.string().optional(),
  price: z.string().optional(),
  date: z.string().optional(),
  address: z.string().optional(),
  description: z.string().optional(),
  article: z.url({ protocol: /^https$/ }).optional(),
  minutes: z.number().positive().max(600).optional(),
});
export type Site = z.infer<typeof listing>;
export const km = (a: number[], b: number[]) =>
  111.2 *
  Math.hypot(
    (a[0] - b[0]) * Math.cos(((a[1] + b[1]) * Math.PI) / 360),
    a[1] - b[1],
  );
export const holiday = (q: Input) =>
  ["Train", "Bus", "Flight"].includes(q.mode) ||
  q.purpose === "Destination holiday";
export const fare = (q: Input) =>
  Math.ceil(
    (q.fare || 0) *
      (q.groupFare ? 1 : q.people + q.children) *
      (q.back && !q.roundFare ? 2 : 1),
  );
export function category(kind: string) {
  if (/hotel|guest_house|hostel|resort/.test(kind)) return "Stay";
  if (/restaurant|cafe|food/.test(kind)) return "Food";
  if (/fuel|charging/.test(kind)) return "Fuel";
  if (/station/.test(kind)) return "Terminal";
  if (/toilets/.test(kind)) return "Toilet";
  if (/hospital/.test(kind)) return "Hospital";
  if (/rest_area|services/.test(kind)) return "Rest";
  if (/waterfall/.test(kind)) return "Waterfall";
  if (/parking/.test(kind)) return "Parking";
  if (/market/.test(kind)) return "Market";
  if (/fort|castle|monument|ruins|archaeological/.test(kind)) return "Heritage";
  if (/garden|park|reserve|viewpoint/.test(kind)) return "Nature";
  if (/museum|gallery/.test(kind)) return "Museum";
  if (/place_of_worship/.test(kind)) return "Religious site";
  return "Sight";
}
export const sight = (a: Site) =>
  ![
    "Food",
    "Stay",
    "Terminal",
    "Fuel",
    "Parking",
    "Hospital",
    "Toilet",
    "Rest",
  ].includes(a.kind);
export const dedupe = (rows: Site[]) => {
  const seen = new Set<string>(),
    aliases = new Map<string, Site[]>();
  return rows.filter((a) => {
    const id = a.name
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{Letter}\p{Number}\p{Mark}]/gu, "");
    const short = a.name.split(",")[0].trim().toLowerCase();
    const similar = aliases.get(short) || [];
    if (!id || seen.has(id) || similar.some((b) => km(a.xy, b.xy) < 0.05))
      return false;
    aliases.set(short, [...similar, a]);
    seen.add(id);
    return true;
  });
};
export async function destination(
  xy: number[],
  api: (type: string, args: object) => Promise<any>,
  signal: AbortSignal,
) {
  const local = await Promise.all(
    ["directory", "regions"].map((n) =>
      fetch("/" + n + ".json", { signal })
        .then((r) => r.json())
        .then((rows) =>
          Array.isArray(rows)
            ? rows.filter((row) => listing.safeParse(row).success)
            : [],
        )
        .catch(() => []),
    ),
  );
  const saved: Site[] = local
    .flat()
    .filter((a) => km(a.xy, xy) < 28)
    .map((a) => (/\bwada\b/i.test(a.name) ? { ...a, kind: "Heritage" } : a));
  const search = async (pt: number[]) =>
    api("near", { xy: pt })
      .then((data) =>
        z.array(listing).parse(
          data.map((a: Site) => ({
            ...a,
            source:
              "https://en.wikipedia.org/wiki/" + encodeURIComponent(a.name),
          })),
        ),
      )
      .catch(() => null);
  const [near, services] = await Promise.all([
    search(xy),
    api("services", { xy })
      .then((data) => z.array(listing).parse(data))
      .catch(() => null),
  ]);
  let rows = dedupe([...saved, ...(near || [])]);
  if (near && rows.filter(sight).length < 8) {
    for (const [dx, dy] of [
      [0.095, 0],
      [-0.095, 0],
      [0, 0.1],
      [0, -0.1],
    ]) {
      signal.throwIfAborted();
      const found = await search([xy[0] + dx, xy[1] + dy]);
      if (!found) break;
      rows = dedupe([...rows, ...found]);
      if (rows.filter(sight).length > 18) break;
    }
  }
  for (const v of services || [])
    rows.push({
      ...v,
      kind: category(v.kind),
      source:
        "https://www.openstreetmap.org/?mlat=" + v.xy[1] + "&mlon=" + v.xy[0],
      checked: new Date().toISOString(),
    });
  signal.throwIfAborted();
  return {
    guide: dedupe(rows).slice(0, 240),
    coverage:
      near === null
        ? services?.length
          ? "Partial coverage · local services and saved guides. Wikipedia unavailable."
          : "Live discovery unavailable · saved listings only"
        : rows.length
          ? "Partial coverage · Wikipedia and saved guides" +
            (services === null
              ? " · Local services unavailable or unconfigured"
              : " · OpenStreetMap")
          : services === null
            ? "No Wikipedia matches · local services unavailable or unconfigured"
            : "No matching listings in sampled areas",
  };
}
export const modesLocal: Record<string, [number, number, number]> = {
  Walk: [4, 0, 0],
  Auto: [19, 25, 17],
  Taxi: [23, 60, 22],
  Metro: [25, 15, 3],
  "Local bus": [16, 10, 2],
  Bicycle: [12, 0, 0],
  Motorcycle: [24, 0, 4],
  Car: [22, 0, 9],
  Rental: [22, 0, 12],
};
export type Move = {
  from: Site;
  to: Site;
  at: number;
  day: number;
  minutes: number;
  visit: number;
  cost: number;
  mode: string;
  distance?: number;
  label: string;
  id: string;
  line?: number[][];
  provider?: string;
};
export const ist = (date: string, time: string) =>
  Date.parse(date + "T" + time + ":00+05:30");
export const midnight = (at: number) =>
  Math.floor((at + 19800000) / 86400000) * 86400000 - 19800000;
export const holidayEnd = (q: Input, arrival: number) =>
  q.back
    ? ist(q.back, q.returnTime || q.time)
    : midnight(arrival) + ((q.holidayDays ?? 1) - 1) * 86400000 + 21 * 3600000;
export function roomQuote(q: Input, name: string) {
  const quote = q.roomQuotes?.find(
    (s) => s.split("|").slice(2).join("|") === name,
  );
  const [rate, capacity] = (quote || "").split("|").map(Number);
  if (
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 100 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 1e7
  )
    return;
  const rooms = Math.ceil((q.people + q.children) / capacity);
  return { rate, capacity, rooms, total: Math.ceil(rate * rooms) };
}
export function cityPlan(q: Input, r: Research, arrival: number) {
  const rows = r.guide || [],
    moves: Move[] = [],
    alerts: string[] = [];
  const center: Site = {
    name: q.to,
    xy: r.base.line.at(-1)!,
    kind: "Terminal",
  };
  const terminal = rows.find((a) => a.name === q.terminal) || {
    ...center,
    name: q.to + " centre · terminal unconfirmed",
  };
  const lodging = rows.find((a) => a.name === q.hotel) ||
    rows
      .filter((a) => a.kind === "Stay")
      .sort((a, b) => km(a.xy, center.xy) - km(b.xy, center.xy))[0] || {
      ...center,
      name: q.to + " centre · choose a stay",
      kind: "Stay",
    };
  const end = holidayEnd(q, arrival);
  const departure =
    rows.find((a) => a.kind === "Terminal" && a.name === q.departureTerminal) ||
    terminal;
  const nightly = roomQuote(q, lodging.name)?.total ?? q.room;
  if (q.back && arrival >= end)
    alerts.push(
      "Return leaves before you can explore. Change your travel dates.",
    );
  const used = new Set<string>(),
    n = q.people + q.children;
  let prev = terminal,
    now = arrival,
    day = 1;
  const defaults = q.localMode || "Auto";
  function travel(to: Site, from = prev, index = moves.length) {
    const mode =
      q.legModes
        ?.find((x) => x.endsWith("|" + day + "|" + index + "|" + to.name))
        ?.split("|")[0] || defaults;
    const [speed, base, rate] = modesLocal[mode] || modesLocal.Auto;
    const road = r.segments?.find(
      (s) => s.mode === mode && s.key === from.xy.join() + ":" + to.xy.join(),
    );
    const distance = road?.km ?? km(from.xy, to.xy) * 1.32;
    const minutes = road
      ? Math.ceil(road.min)
      : distance < 0.01
        ? 0
        : Math.ceil(
            (distance / speed) * 60 +
              (/Metro|bus/.test(mode) ? 12 : mode === "Walk" ? 0 : 5),
          );
    const cost =
      distance < 0.01
        ? 0
        : Math.ceil(
            (base + distance * rate) *
              (/Metro|bus/.test(mode)
                ? n
                : Math.ceil(
                    n / (mode === "Auto" ? 3 : mode === "Motorcycle" ? 2 : 4),
                  )),
          );
    return {
      mode,
      distance,
      minutes,
      cost,
      line: road?.line,
      provider: road?.provider,
    };
  }
  function go(to: Site, label: string, visit: number) {
    const m = travel(to);
    moves.push({
      from: prev,
      to,
      day,
      at: now,
      ...m,
      label,
      visit,
      id: "city-" + day + "-" + label + "-" + to.name,
    });
    now += (visit + m.minutes) * 60000;
    prev = to;
  }
  const picks = q.localPicks || [];
  const pool = rows.filter(
    (a) =>
      (sight(a) || picks.includes(a.name)) && !(q.omit || []).includes(a.name),
  );
  const rank = (a: Site) =>
    km(prev.xy, a.xy) +
    0.28 * km(lodging.xy, a.xy) -
    (a.description ? 1 : 0) +
    (q.budget < q.room + q.food * n * 3 ? km(prev.xy, a.xy) : 0);
  function meal(
    label: string,
    duration: number,
    fits: (place: Site, duration: number) => boolean,
  ) {
    const e = rows
      .filter((a) => a.kind === "Food" && !used.has(a.name))
      .sort((a, b) => km(a.xy, prev.xy) - km(b.xy, prev.xy))[0];
    const place =
      e && km(e.xy, prev.xy) < 1.5
        ? e
        : { name: "Food near " + prev.name, xy: prev.xy, kind: "Food" };
    if (!fits(place, duration)) return;
    go(place, label, duration);
    used.add(place.name);
  }
  for (
    let date = midnight(arrival);
    date <= midnight(end) && day <= 366;
    date += 86400000, day++
  ) {
    const final = midnight(end) === date && !!q.back;
    const leave = final
      ? end - (q.bufferMinutes ?? 60) * 60000
      : date + 21 * 3600000;
    now = Math.max(
      now,
      date +
        (final ? Math.max(0, Math.min(8, (leave - date) / 3600000 - 2)) : 8) *
          3600000,
    );
    if (day === 1 && (arrival < leave || !final)) {
      now = arrival;
      go(
        lodging,
        now + travel(lodging).minutes * 60000 >=
          (q.checkin
            ? ist(
                new Date(date + 19800000).toISOString().slice(0, 10),
                q.checkin,
              )
            : date + 12 * 3600000)
          ? "Check-in & rest"
          : "Luggage & rest",
        45,
      );
      now = Math.max(now, date + 8 * 3600000);
    }
    if (now >= leave && !final) {
      continue;
    }
    if (final && day > 1) {
      if (q.checkout && now <= date + 8 * 3600000) {
        const limit = ist(
          new Date(date + 19800000).toISOString().slice(0, 10),
          q.checkout,
        );
        now = Math.max(arrival, Math.min(now, limit - 15 * 60000));
      }
      go(lodging, "Checkout · leave bags", 15);
    }
    function fits(place: Site, duration: number) {
      const required =
        travel(place).minutes +
        duration +
        travel(lodging, place, moves.length + 1).minutes +
        (final ? 15 + travel(departure, lodging, moves.length + 2).minutes : 0);
      return now + required * 60000 <= leave;
    }
    const times = [
      ["Breakfast", 8, 35],
      ["Morning", 9, 60],
      ["Lunch", 13, 50],
      ["Afternoon", 14, 60],
      ["Snack", 16.5, 25],
      ["Evening", 17.25, 45],
      ["Dinner", 19.5, 45],
    ] as const;
    for (const [label, hour, dur] of times) {
      const at = date + hour * 3600000;
      if (now > at + 90 * 60000 || at >= leave) continue;
      const slot = Math.max(now, at);
      if (
        slot + (dur + travel(lodging).minutes + (final ? 65 : 25)) * 60000 >
        leave
      )
        continue;
      now = slot;
      if (["Breakfast", "Lunch", "Snack", "Dinner"].includes(label)) {
        meal(label, dur, fits);
        continue;
      }
      const value = (a: Site) =>
        rank(a) -
        ((q.interests || [q.interest]).includes(a.kind) ? 3 : 0) -
        (a.kind === "Market" && label === "Evening" ? 6 : 0) -
        (/wada|palace|museum|fort|temple/i.test(a.name) ? 1 : 0) -
        (q.children && /garden|park|zoo/i.test(a.name) ? 2 : 0);
      const ordered = pool
        .filter((a) => !used.has(a.name))
        .sort(
          (a, b) =>
            (picks.includes(a.name) ? picks.indexOf(a.name) : 999) -
              (picks.includes(b.name) ? picks.indexOf(b.name) : 999) ||
            value(a) - value(b),
        );
      for (const a of ordered) {
        const m = travel(a),
          visit = a.minutes || dur;
        if (day === 1 && m.distance > 7 && !picks.includes(a.name)) continue;
        if (
          label === "Evening" &&
          /museum|fort|palace/i.test(a.name) &&
          !picks.includes(a.name)
        )
          continue;
        const hours = a.hours?.match(
          /^(\d\d?):(\d\d)\s*[-–]\s*(\d\d?):(\d\d)$/,
        );
        const start = (now - date) / 60000 + m.minutes;
        if (
          hours &&
          (start < +hours[1] * 60 + +hours[2] ||
            start + visit > +hours[3] * 60 + +hours[4])
        )
          continue;
        if (!fits(a, visit)) continue;
        go(a, label, visit);
        used.add(a.name);
        break;
      }
    }
    if (final) {
      const transfer =
        travel(lodging).minutes +
        15 +
        travel(departure, lodging, moves.length + 1).minutes;
      now = Math.max(now, leave - Math.max(90, transfer) * 60000);
    }
    if (prev !== lodging || final)
      go(
        lodging,
        final
          ? "Collect bags after checkout"
          : day === 1
            ? "Check in / return to stay"
            : "Return to stay",
        final ? 15 : 0,
      );
    if (final) {
      go(departure, "Departure terminal", 0);
      if (now > leave)
        alerts.push(
          "Return transfer cuts into your departure buffer. Remove a stop or leave later.",
        );
    }
  }
  for (const extra of r.inserts || []) {
    const idx = moves.findIndex((a) => a.id === extra.before);
    if (idx < 0 || extra.via.legs.length !== 2) {
      alerts.push("Review unscheduled addition · " + extra.site.name);
      continue;
    }
    const orig = moves[idx],
      to = extra.site;
    const [first, second] = extra.via.legs;
    const [, base, rate] = modesLocal[orig.mode] || modesLocal.Auto;
    const multiplier = /Metro|bus/.test(orig.mode)
      ? n
      : Math.ceil(
          n / (orig.mode === "Auto" ? 3 : orig.mode === "Motorcycle" ? 2 : 4),
        );
    const added: Move = {
      ...orig,
      id: "city-extra-" + orig.day + "-" + to.name,
      label: "Added stop",
      to,
      visit: to.minutes || 45,
      minutes: Math.ceil(first.min),
      cost: Math.ceil((base + rate * first.km) * multiplier),
      distance: first.km,
      line: undefined,
      provider: extra.via.source,
    };
    const replaced = {
      ...orig,
      from: to,
      minutes: Math.ceil(second.min),
      cost: Math.ceil((base + rate * second.km) * multiplier),
      distance: second.km,
      line: undefined,
      provider: extra.via.source,
      at: orig.at + (added.minutes + added.visit) * 60000,
    };
    const delta =
      replaced.at - orig.at + (replaced.minutes - orig.minutes) * 60000;
    moves.splice(idx, 1, added, replaced);
    for (const a of moves.slice(idx + 2)) if (a.day === orig.day) a.at += delta;
    const last = moves.at(-1)!;
    if (
      q.back &&
      last.at + last.minutes * 60000 > end - (q.bufferMinutes ?? 60) * 60000
    )
      alerts.push("Added stop conflicts with departure buffer.");
  }
  if (picks.some((x) => !used.has(x)))
    alerts.push(
      "Some selected visits could not fit. Check available time or hours.",
    );
  return {
    moves,
    alerts,
    lodging,
    nightly,
    departure,
    terminal,
    cost: moves.reduce((s, a) => s + a.cost, 0),
  };
}
