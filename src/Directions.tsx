import { useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowUp,
  CarFront,
  Bike,
  Motorbike,
  Footprints,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  History,
  Plus,
  CirclePlus,
  Search,
  Hotel,
  Fuel,
  Utensils,
  Route,
  Navigation,
  MapPin,
  X,
  LocateFixed,
  ArrowRight,
  Landmark,
  Camera,
  Check,
  Menu,
} from "lucide-react";
import Atlas from "./Atlas";
import { type Trip, hours, money, load, persist } from "./model";
import { type Site, dedupe, category, km, sight, listing } from "./holiday";
import {
  initial,
  road,
  length,
  drivingMinutes,
  plan,
  nearby,
  type Candidate,
  type Road,
} from "./engine";
import { gallery, Credit, defaults } from "./Guide";
import { distances, profileFor } from "./navigation";
import { cities, places } from "./data";
import { call } from "./circuit";
import { view, fresh } from "./journey";
import "./directions.css";
import { lazy, Suspense } from "react";
import { time } from "./model";
import { transit, type Input } from "./engine";
import { Lock, LockOpen, ArrowDownUp } from "lucide-react";
import Breakdown from "./Breakdown";
const TripTools = lazy(() => import("./TripTools"));
const modes = [
  ["Car", CarFront],
  ["Motorcycle", Motorbike],
  ["Scooter", Bike],
  ["Walk", Footprints],
  ["Bicycle", Bike],
] as const;
const blank = (): Site => ({ name: "", xy: [], kind: "Stop" });
const fromTrip = (v: Trip): Site[] => [
  { name: v.q.from, xy: v.q.originMatch?.xy || v.out.line[0], kind: "City" },
  ...v.stops,
  { name: v.q.to, xy: v.q.targetMatch?.xy || v.out.line.at(-1)!, kind: "City" },
];
function photo(a: Site) {
  return gallery[a.name] || gallery[a.name.split(",")[0]];
}
const cache = new Map<string, Road>();
async function route(points: number[][], mode: string, signal: AbortSignal) {
  const costing = profileFor(mode),
    key = JSON.stringify([points, costing]),
    found = cache.get(key);
  if (found) return found;
  const r = road.parse(await call("route", { pts: points, costing }, signal));
  if (r.legs.length !== points.length - 1) throw Error("Incomplete route");
  if (cache.size > 35) cache.clear();
  cache.set(key, r);
  return r;
}
export default function Directions({
  trip,
  trips,
  edit: editTrip,
  write,
}: {
  trip?: Trip;
  trips: Trip[];
  edit: (q: Input) => void;
  write: (t: Trip) => void;
}) {
  const [connection, reconnect] = useState(navigator.onLine);
  useEffect(() => {
    const sync = () => reconnect(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const [rows, set] = useState<Site[]>(() =>
      trip ? fromTrip(trip) : [blank(), blank()],
    ),
    [mode, drive] = useState(trip?.q.mode || "Car"),
    [draft, commit] = useState(trip),
    line = draft?.out,
    totals = draft && plan(draft.q, draft.r, draft.out, draft.stops),
    [locks, pin] = useState<string[]>(trip?.locked || []),
    [preview, propose] = useState<Trip>(),
    [tool, open] = useState(
      trip && sessionStorage.getItem("launch") === trip.id ? "Live" : "",
    ),
    [tall, raise] = useState(false),
    [status, say] = useState(""),
    [retry, refresh] = useState(0),
    [busy, wait] = useState(false),
    [saving, lock] = useState(false),
    [fold, hide] = useState(false),
    [index, edit] = useState(-1),
    [suggest, choices] = useState<Site[]>([]),
    [query, search] = useState(""),
    [kind, filter] = useState(""),
    [local, store] = useState<Site[]>([]),
    [found, results] = useState<Site[]>([]),
    [active, show] = useState<Site>(),
    [detail, details] = useState(false),
    [service, report] = useState(""),
    [library, history] = useState(false);
  const sheet = useRef<HTMLDivElement>(null),
    inputs = useRef<(HTMLInputElement | null)[]>([]),
    pending = useRef<AbortController | null>(null);
  useEffect(() => {
    sessionStorage.removeItem("launch");
  }, []);
  useEffect(() => {
    if (trip) {
      set(fromTrip(trip));
      drive(trip.q.mode);
      commit(trip);
      pin(trip.locked || []);
    }
  }, [trip]);
  const valid = rows.every((a) => a.xy.length === 2 && a.name.trim());
  const key = JSON.stringify([mode, rows.map((a) => [a.name, a.xy])]);
  const original =
    trip &&
    key ===
      JSON.stringify([trip.q.mode, fromTrip(trip).map((a) => [a.name, a.xy])]);
  const selectedMode = ["SUV", "EV", "Rental"].includes(mode) ? "Car" : mode;
  const queryText = index < 0 ? "" : rows[index]?.name || "";
  useEffect(() => {
    const c = new AbortController();
    Promise.all(
      ["regions", "directory"].map((n) =>
        fetch("/" + n + ".json", { signal: c.signal })
          .then((r) => r.json())
          .catch(() => []),
      ),
    ).then((all) =>
      store(all.flat().filter((a) => listing.safeParse(a).success)),
    );
    return () => {
      c.abort();
      pending.current?.abort();
    };
  }, []);
  const pool = useMemo(
    () =>
      dedupe([
        ...(trip?.r.options || []),
        ...places,
        ...local,
        ...(trip?.r.guide || []),
        ...(trip?.r.services || []).map((a) => ({
          ...a,
          kind: category(a.kind),
        })),
      ]),
    [local, trip],
  );
  useEffect(() => {
    const c = new AbortController();
    say("");
    search("");
    filter("");
    commit(undefined);
    pending.current?.abort();
    lock(false);
    propose(undefined);
    results([]);
    report("");

    details(false);
    show(undefined);
    if (!valid) {
      wait(false);
      return;
    }
    if (new Set(rows.map((a) => a.name.toLowerCase())).size !== rows.length) {
      say("Choose distinct stops for this route.");
      wait(false);
      return;
    }
    if (original) {
      commit(trip);
      wait(false);
      return;
    }
    wait(true);
    const timer = setTimeout(
      () =>
        route(
          rows.map((a) => a.xy),
          mode,
          c.signal,
        )
          .then((v) => measure(rows, v, c))
          .then((v) => {
            if (!c.signal.aborted) {
              commit(v);
              if (trip) write(v);
            }
          })
          .catch(() => {
            if (!c.signal.aborted)
              say(
                "Route unavailable. Check the stops or try another travel mode.",
              );
          })
          .finally(() => {
            if (!c.signal.aborted) wait(false);
          }),
      320,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [key, retry]);
  useEffect(() => {
    choices([]);
    if (index < 0 || !queryText.trim() || rows[index]?.xy.length) return;
    const c = new AbortController(),
      word = queryText.trim().toLowerCase();
    const saved = [
      ...Object.entries(cities).map(([name, xy]) => ({
        name,
        xy,
        kind: "City",
      })),
      ...pool,
    ]
      .filter((a) => a.name.toLowerCase().includes(word))
      .slice(0, 4);
    choices(saved);
    if (word.length < 3) return;
    const timer = setTimeout(
      () =>
        call("photon", { name: queryText }, c.signal)
          .then((v) => {
            if (!c.signal.aborted)
              choices(
                dedupe([
                  ...saved,
                  ...v.map((a: Site) => ({ ...a, kind: "Place" })),
                ]).slice(0, 7),
              );
          })
          .catch(() => {
            if (!c.signal.aborted && !saved.length)
              say(
                "Location search unavailable. Try a saved place or reconnect.",
              );
          }),
      500,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [index, queryText, pool, key]);
  const around = useMemo(() => {
    if (!line || transit(draft!.q)) return [];
    const filtered = dedupe([...found, ...pool]).filter(
      (a) =>
        ![...rows, ...(draft?.r.returnStops || [])].some(
          (v) => v.name === a.name || km(v.xy, a.xy) < 0.08,
        ),
    );
    return nearby(
      line.line,
      filtered.map((a) => ({
        ...a,
        minutes:
          a.minutes ||
          (a.kind === "Fuel"
            ? 10
            : a.kind === "Rest"
              ? 20
              : a.kind === "Stay"
                ? 480
                : 45),
        hours: a.hours || "",
      })),
      draft?.q || initial,
    ).sort(
      (a, b) => Number(!!photo(b)) - Number(!!photo(a)) || a.index - b.index,
    );
  }, [pool, line, found]);
  const region = (a: Site) =>
    km(a.xy, rows[0].xy) < 10
      ? "Near start"
      : km(a.xy, rows.at(-1)!.xy) < 10
        ? "Near destination"
        : "Outbound";
  const ideas = useMemo(() => {
    if (!draft || !totals || transit(draft.q)) return [];
    const cum = distances(draft.out.line),
      picked = new Set<string>(),
      items = [];
    for (const e of totals.events) {
      if (e.back) continue;
      const hour = new Date(e.at + 19800000).getUTCHours();
      const type = /Overnight/.test(e.label)
        ? "Stay"
        : /Refuel|Charge/.test(e.label)
          ? "Fuel"
          : /Meal/.test(e.label)
            ? (hour >= 7 && hour <= 9) ||
              (hour >= 12 && hour <= 14) ||
              hour >= 18
              ? "Food"
              : "Rest"
            : "";
      if (!type) continue;
      const target = (e.offset / length(draft.out)) * cum.at(-1)!;
      const diff = (a: (typeof around)[number]) =>
        Math.abs(cum[Math.floor(a.index)] - target) + a.d;
      const best = around
        .filter((a) => a.kind === type && !picked.has(a.name) && diff(a) < 25)
        .sort((a, b) => diff(a) - diff(b))[0];
      if (best) {
        picked.add(best.name);
        items.push({
          best,
          label:
            type === "Food"
              ? hour < 10
                ? "Breakfast"
                : hour < 15
                  ? "Lunch"
                  : "Dinner"
              : type,
          at: e.at,
        });
      }
    }
    return items;
  }, [around, draft]);
  const list = around.filter(
    (a) =>
      (kind ? a.kind === kind : query.trim() || sight(a)) &&
      (a.name + " " + a.kind + " " + ((a as Site).area || ""))
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  useEffect(() => {
    if (!line || !connection || transit(draft!.q)) {
      report("");
      return;
    }
    const c = new AbortController();
    const timer = setTimeout(async () => {
      report("Checking for more places…");
      const pts = line.line,
        cum = distances(pts);
      const data: Site[] = [];
      for (const frac of [1, 0.5, 0.2, 0.8, 0]) {
        if (c.signal.aborted) return;
        const xy = pts[cum.findIndex((v) => v >= cum.at(-1)! * frac)];
        const v = await call("services", { xy }, c.signal).catch(() => []);
        if (c.signal.aborted) return;
        data.push(...v.map((a: Site) => ({ ...a, kind: category(a.kind) })));
        results(dedupe(data));
      }
      report(
        data.length
          ? "Sampled along the route · OpenStreetMap"
          : "Live places unavailable or empty. Showing saved matches.",
      );
    }, 650);
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [line, connection]);
  function update(i: number, a: Site) {
    set(rows.map((v, j) => (i === j ? a : v)));
  }
  function choose(i: number, a: Site) {
    update(i, a);
    edit(-1);
    inputs.current[i]?.blur();
  }
  function reorder(i: number, j: number) {
    const v = rows.slice();
    v.splice(j, 0, ...v.splice(i, 1));
    set(v);
    edit(-1);
  }
  async function add(a: Site) {
    if (rows.length >= 8) return;
    const path = line?.line || [];
    if (!path.length || guarded) return;
    const closest = (xy: number[]) => {
      let n = 0,
        min = Infinity;
      path.forEach((v, i) => {
        const d = km(v, xy);
        if (d < min) {
          min = d;
          n = i;
        }
      });
      return n;
    };
    const at = closest(a.xy),
      i = rows.findIndex((v, j) => j > 0 && closest(v.xy) > at);
    const v = rows.slice();
    v.splice(i < 0 ? rows.length - 1 : i, 0, a);
    const c = new AbortController();
    pending.current = c;
    lock(true);
    say("Measuring this detour…");
    show(undefined);
    edit(-1);
    sheet.current?.scrollTo(0, 0);
    try {
      const road = await route(
        v.map((a) => a.xy),
        mode,
        c.signal,
      );
      const t = await measure(v, road, c);
      c.signal.throwIfAborted();
      propose(t);
      say("");
    } catch {
      if (!c.signal.aborted) say("Detour unavailable. No changes made.");
    } finally {
      if (!c.signal.aborted) lock(false);
    }

    edit(-1);
    sheet.current?.scrollTo(0, 0);
  }
  function focus(a: Site) {
    show(a);
    hide(false);
    edit(-1);
    sheet.current?.scrollTo(0, 0);
  }
  function gps() {
    if (saving) return;
    if (!navigator.geolocation)
      return say("Location unavailable. Enter a starting point.");
    navigator.geolocation.getCurrentPosition(
      (p) =>
        choose(0, {
          name: "Your location",
          xy: [p.coords.longitude, p.coords.latitude],
          kind: "Start",
        }),
      () => say("Location unavailable. Enter a starting point."),
    );
  }
  async function measure(rows: Site[], line: Road, c: AbortController) {
    const first = rows[0],
      last = rows.at(-1)!,
      pts = [first.xy, last.xy];
    const same =
      trip &&
      trip.q.mode === mode &&
      JSON.stringify(pts) ===
        JSON.stringify([fromTrip(trip)[0].xy, fromTrip(trip).at(-1)!.xy]);
    const base = same
      ? trip.r.base
      : rows.length === 2
        ? line
        : await route(pts, mode, c.signal);
    const q: Input = {
      ...initial,
      ...trip?.q,
      ...(mode !== trip?.q.mode ? defaults(mode) : {}),
      mode,
      from: first.name,
      to: last.name,
      originMatch: { name: first.name, xy: first.xy },
      targetMatch: { name: last.name, xy: last.xy },
      purpose: trip?.q.purpose || "Road trip",
      estimatedRoad: false,
      confirmedFree:
        same &&
        rows.length === trip.stops.length + 2 &&
        trip.stops.every((a, i) => a.name === rows[i + 1].name)
          ? trip.q.confirmedFree
          : [],
      date:
        trip?.q.date ||
        new Date(Date.now() + 19800000).toISOString().slice(0, 10),
    };
    const stops: Candidate[] = [];
    for (const [i, a] of rows.slice(1, -1).entries()) {
      const via =
        (same &&
          trip.stops.find((v) => v.name === a.name && km(v.xy, a.xy) < 0.001)
            ?.route) ||
        (rows.length === 3
          ? line
          : await route([first.xy, a.xy, last.xy], mode, c.signal));
      stops.push({
        ...a,
        minutes: a.minutes || 45,
        hours: a.hours || "",
        index: i,
        d: 0,
        add: length(via) - length(base),
        delay: drivingMinutes(via, q) - drivingMinutes(base, q),
        route: via,
      });
    }
    const returnBase = same
      ? trip.r.home
      : q.back
        ? await route([...pts].reverse(), mode, c.signal)
        : undefined;
    const returnStops: Candidate[] = [];
    if (!same && returnBase) {
      for (const s of trip?.r.returnStops || []) {
        const via = await route([last.xy, s.xy, first.xy], mode, c.signal);
        returnStops.push({
          ...s,
          route: via,
          add: length(via) - length(returnBase),
          delay: drivingMinutes(via, q) - drivingMinutes(returnBase, q),
        });
      }
    }
    const home =
      returnStops.length > 1
        ? await route(
            [last.xy, ...returnStops.map((v) => v.xy), first.xy],
            mode,
            c.signal,
          )
        : returnStops[0]?.route || returnBase;
    const r = same
      ? {
          ...trip.r,
          base,
          options: [
            ...stops,
            ...trip.r.options.filter(
              (v) => !stops.some((a) => a.name === v.name),
            ),
          ],
        }
      : {
          base,
          home,
          returnBase,
          returnStops,
          returnOptions: returnStops,
          options: stops,
          guide: local.filter((a) => km(a.xy, last.xy) < 28),
          weather: "Forecast unavailable",
          warnings: [],
        };
    const t: Trip = {
      id: crypto.randomUUID(),
      expenses: [],
      history: [],
      packing: [],
      journal: "",
      done: [],
      ...trip,
      q,
      r,
      out: line,
      stops,
      locked: locks,
    };
    plan(q, r, line, stops);
    c.signal.throwIfAborted();
    return t;
  }
  function save(start: boolean) {
    if (!draft || saving) return;
    if (start) {
      const departure = totals!.events[0].at;
      if (
        !load("journey-" + draft.id, fresh).active &&
        departure > Date.now() + 60000 &&
        !confirm(
          "Departure scheduled for " + time(departure) + " IST. Start early?",
        )
      )
        return;
      persist("journey-" + draft.id, {
        ...load("journey-" + draft.id, fresh),
        active: true,
      });
      if (!trip) sessionStorage.setItem("launch", draft.id);
    }
    write(draft);
    if (!trip) location.hash = draft.id;
    else if (start) open("Live");
  }
  const pins = [
    ...rows
      .filter((a) => a.xy.length)
      .map((a, i) => ({
        ...a,
        badge: String(i + 1),
        state: i === rows.length - 1 ? "end" : "main",
      })),
    ...(draft?.r.returnStops || []).map((a, i) => ({
      ...a,
      badge: "R" + (i + 1),
      state: "main",
    })),
    ...list.reduce<Site[]>((out, a) => {
      if (out.length < 10 && out.every((b) => km(a.xy, b.xy) > 12)) out.push(a);
      return out;
    }, []),
  ];
  const close = trip ? "#trips" : "#home";
  const frozen =
    !!trip && (transit(trip.q) || load("journey-" + trip.id, fresh).active);
  const guarded = saving || !!preview || frozen || !!tool;
  return (
    <>
      <div
        inert={!!tool}
        className={
          "directionsPage" + (fold ? " collapsed" : tall ? " tall" : "")
        }
      >
        <div className="drRail">
          <a href="#home" aria-label="TripMe home">
            <img src="/logo.svg" alt="TripMe" />
          </a>
          <button
            onClick={() => {
              hide(false);
              history(!library);
              sheet.current?.scrollTo(0, 0);
            }}
          >
            <History />
            Recent
          </button>
          <a href="#saved">
            <Bookmark />
            Saved
          </a>
          <hr />
          {rows
            .slice(1)
            .filter((a) => a.xy.length)
            .map((a) => (
              <button key={a.name} title={a.name} onClick={() => focus(a)}>
                {photo(a) ? (
                  <img src={"/" + photo(a).path} alt="" />
                ) : (
                  <MapPin />
                )}
                <span>{a.name}</span>
              </button>
            ))}
          <a className="drTrips" href="#trips">
            <Route />
            My trips
          </a>
        </div>
        <div className="drSheet" ref={sheet}>
          <button
            className="drHandle"
            aria-label="Resize planning panel"
            onClick={(e) => {
              if (e.currentTarget.dataset.drag !== "yes") raise(!tall);
              e.currentTarget.dataset.drag = "";
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.dataset.y = String(e.clientY);
            }}
            onPointerUp={(e) => {
              const d = e.clientY - Number(e.currentTarget.dataset.y);
              if (Math.abs(d) > 25) {
                e.currentTarget.dataset.drag = "yes";
                raise(d < 0);
                e.currentTarget.blur();
              }
            }}
          >
            <i />
          </button>
          {library && (
            <div className="drRecent">
              <button onClick={() => history(false)}>
                <X />
                Close
              </button>
              <h3>Recent routes</h3>
              {trips
                .filter(
                  (v) =>
                    !["Flight", "Train", "Bus"].includes(v.q.mode) &&
                    !v.q.estimatedRoad,
                )
                .slice(0, 9)
                .map((v) => (
                  <a key={v.id} href={"#directions/" + v.id}>
                    {v.q.from} → {v.q.to}
                  </a>
                ))}
              <a href="#trips">View my trips</a>
            </div>
          )}
          <div className="drModes">
            <button
              aria-label="Recent routes"
              onClick={() => history(!library)}
            >
              <Menu />
            </button>
            {modes.map(([n, Icon]) => (
              <button
                disabled={guarded}
                key={n}
                title={n}
                aria-label={n}
                aria-pressed={selectedMode === n}
                onClick={() => drive(n)}
              >
                <Icon size={21} />
              </button>
            ))}
            <a href={close} aria-label="Close directions">
              <X />
            </a>
          </div>
          <fieldset className="drStops" disabled={guarded}>
            {rows.map((a, i) => (
              <div
                key={i}
                className={"drRow" + (i === rows.length - 1 ? " last" : "")}
              >
                <i />
                {i === rows.length - 1 && (
                  <MapPin className="drEnd" size={17} />
                )}
                <input
                  autoComplete="off"
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  readOnly={locks.includes(a.name)}
                  value={a.name}
                  placeholder={
                    i === 0 ? "Choose starting point" : "Choose destination"
                  }
                  aria-label={i === 0 ? "Origin" : "Destination " + i}
                  onFocus={(e) => {
                    edit(i);
                    e.target.select();
                  }}
                  onBlur={() =>
                    setTimeout(() => edit((n) => (n === i ? -1 : n)), 175)
                  }
                  onChange={(e) => {
                    edit(i);
                    update(i, { ...blank(), name: e.target.value });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && suggest.length)
                      choose(i, suggest[0]);
                    if (e.key === "Escape") edit(-1);
                  }}
                />
                <div className="drActions">
                  {a.name && a.xy.length > 0 && (
                    <button
                      aria-label={
                        (locks.includes(a.name) ? "Unlock " : "Lock ") + a.name
                      }
                      onClick={() => {
                        const l = locks.includes(a.name)
                          ? locks.filter((n) => n !== a.name)
                          : [...locks, a.name];
                        pin(l);
                        if (draft) {
                          const t = { ...draft, locked: l };
                          commit(t);
                          if (trip) write(t);
                        }
                      }}
                    >
                      {locks.includes(a.name) ? <Lock /> : <LockOpen />}
                    </button>
                  )}
                  {!i && (
                    <button
                      disabled={locks.includes(a.name)}
                      title="Use my location"
                      onClick={gps}
                    >
                      <LocateFixed />
                    </button>
                  )}
                  {i > 0 && (
                    <button
                      aria-label={"Move up " + a.name}
                      disabled={
                        locks.includes(a.name) ||
                        locks.includes(rows[i - 1].name)
                      }
                      title="Move up"
                      onClick={() => reorder(i, i - 1)}
                    >
                      <ArrowUp />
                    </button>
                  )}
                  {rows.length > 2 && (
                    <button
                      aria-label={"Remove " + a.name}
                      disabled={locks.includes(a.name)}
                      title="Remove"
                      onClick={() => set(rows.filter((_, j) => i !== j))}
                    >
                      <X />
                    </button>
                  )}
                </div>
                {index === i && suggest.length > 0 && (
                  <div className="drMatches">
                    {suggest.map((v) => (
                      <button
                        key={v.name}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => choose(i, v)}
                      >
                        <MapPin size={15} />
                        {v.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button
              className="drSwap"
              title="Reverse route"
              disabled={!!locks.length || !valid}
              onClick={() => set([...rows].reverse())}
            >
              <ArrowDownUp size={17} />
            </button>
            {rows.length < 8 && (
              <button
                className="drAdd"
                onClick={() => {
                  set([...rows, blank()]);
                  setTimeout(() => inputs.current[rows.length]?.focus(), 60);
                }}
              >
                <CirclePlus size={21} />
                Add destination
              </button>
            )}
          </fieldset>
          {active && (
            <div className="drPlace">
              <button onClick={() => show(undefined)}>
                <X size={18} />
              </button>
              {photo(active) && (
                <img
                  className="drPhoto"
                  src={"/" + photo(active).path}
                  alt={active.name}
                />
              )}
              <strong>{active.name}</strong>
              <p>
                {region(active)} ·{" "}
                {active.area ||
                  active.xy
                    .map((x) => x.toFixed(4))
                    .reverse()
                    .join(", ")}{" "}
                · {active.minutes || 45} min
              </p>
              <p>
                {active.price
                  ? "Guide price: " + active.price
                  : "Price unconfirmed"}{" "}
                · {active.checked || "Check before visiting"}
              </p>
              <p>
                {active.kind} · {active.hours || "Check opening hours"}
              </p>
              <a href={view(active)} target="_blank" rel="noreferrer">
                View place ↗
              </a>
              {![...rows, ...(draft?.r.returnStops || [])].some(
                (v) => v.name === active.name,
              ) && (
                <button
                  disabled={guarded || rows.length >= 8}
                  onClick={() => add(active)}
                >
                  + Add stop
                </button>
              )}
            </div>
          )}
          {preview && draft && (
            <Breakdown
              t={draft}
              after={preview}
              accept={() => {
                commit(preview);
                set(fromTrip(preview));
                if (trip) write(preview);
                propose(undefined);
              }}
              cancel={() => propose(undefined)}
            />
          )}
          {draft && totals && !preview && (
            <div className="drSummary">
              <div>
                <strong>{hours(totals.drive)}</strong>
                <span>{totals.km.toFixed(1)} km</span>
              </div>
              <p>
                {mode} · {draft.q.back ? "Round trip" : "One way"} ·{" "}
                {hours(totals.elapsed)} overall ·{" "}
                {draft.out.source.split(" · ")[0]}
              </p>
              <div className="drPrice">
                <b>{money(totals.total)} est.</b>
                <span>{money(draft.q.budget - totals.total)} left</span>
              </div>
              <div className="drLinks">
                <button onClick={() => details(!detail)}>
                  {detail ? "Hide details" : "Details"}
                </button>
                <button onClick={() => hide(true)}>Preview</button>
                <button
                  disabled={saving}
                  onClick={() => (trip ? open("Itinerary") : save(false))}
                >
                  {trip ? "Trip tools" : "Save trip"}
                </button>
                <button
                  className="drGo"
                  disabled={saving}
                  onClick={() => save(true)}
                >
                  <Navigation size={15} />{" "}
                  {trip && load("journey-" + trip.id, fresh).active
                    ? "Resume"
                    : "Start"}
                </button>
              </div>
              {trip && (
                <div className="drLinks drExtras">
                  <button onClick={() => open("Assistant")}>Trip AI</button>
                  <button onClick={() => open("Budget")}>Expenses</button>
                  <button onClick={() => open("Discover")}>Discover</button>
                </div>
              )}
              {draft.r.returnStops?.map((s, i) => (
                <p key={s.name}>
                  Return {i + 1} · {s.name} · {s.minutes} min
                </p>
              ))}
              {detail && <Breakdown t={draft} saved={!!trip} />}
            </div>
          )}
          {(busy || status || !valid) && (
            <p className="drMessage" role="status">
              {busy
                ? "Measuring the route…"
                : status || "Choose a location from the suggestions."}
              {!busy && status && !saving && (
                <button onClick={() => refresh(retry + 1)}>Retry</button>
              )}
            </p>
          )}
          {line && (
            <section className="drExplore">
              <h2>Explore along the route</h2>
              <p>{service || "Add a stop to see how the journey changes."}</p>
              {ideas.length > 0 && (
                <details className="drIdeas">
                  <summary>Suggested breaks ({ideas.length})</summary>
                  {ideas.map(({ best, label, at }) => (
                    <button key={best.name} onClick={() => focus(best)}>
                      {label} · {time(at)} · {best.name} · {best.minutes} min ·{" "}
                      {best.d.toFixed(1)} km off route
                    </button>
                  ))}
                </details>
              )}
              <div className="drCards">
                {list.slice(0, 16).map((a, i) => (
                  <article
                    className={
                      (photo(a) ? "hasPhoto" : "") +
                      " " +
                      (i === 0 ? "lead" : "")
                    }
                    key={a.name}
                  >
                    {photo(a) && <img src={"/" + photo(a).path} alt="" />}
                    <button className="drCardBody" onClick={() => focus(a)}>
                      {!photo(a) && <Landmark />}
                      <strong>{a.name}</strong>
                      <span>
                        {a.kind} · {a.d.toFixed(1)} km from route
                      </span>
                    </button>
                    <button
                      className="drCardAdd"
                      aria-label={"Add " + a.name}
                      disabled={guarded || rows.length >= 8}
                      onClick={() => add(a)}
                    >
                      <Plus size={16} /> Add
                    </button>
                  </article>
                ))}
              </div>
              {!list.length && !busy && (
                <p>No matches in this corridor. Try a different search.</p>
              )}
              <details>
                <summary>Photos & sources</summary>
                {list
                  .slice(0, 16)
                  .filter(photo)
                  .map((a) => (
                    <div key={a.name}>
                      {a.name}
                      <Credit
                        name={gallery[a.name] ? a.name : a.name.split(",")[0]}
                      />
                    </div>
                  ))}
              </details>
            </section>
          )}
        </div>
        <div className="drMap">
          <button
            aria-label={fold ? "Show directions" : "Hide directions"}
            className="drFold"
            onClick={() => hide(!fold)}
          >
            {fold ? <ChevronRight /> : <ChevronLeft />}
          </button>
          <Atlas
            directions
            pins={pins}
            paths={
              line
                ? [
                    { line: line.line, color: "#4934db" },
                    ...(draft?.r.home
                      ? [{ line: draft.r.home.line, color: "#00847a" }]
                      : []),
                  ]
                : []
            }
            choose={(a) => focus(a)}
            focus={active?.xy}
            locate={guarded || locks.includes(rows[0].name) ? undefined : gps}
            expand={() => hide(!fold)}
            full={fold}
          />
          <div className="drSearch">
            <label>
              <Search size={17} />
              <input
                aria-label="Search along route"
                placeholder="Search along the route"
                value={query}
                onChange={(e) => {
                  filter("");
                  search(e.target.value);
                  hide(false);
                }}
              />
              {query && (
                <button onClick={() => search("")}>
                  <X size={16} />
                </button>
              )}
            </label>
            {(
              [
                ["Stay", "Hotels", Hotel],
                ["Fuel", "Fuel", Fuel],
                ["Food", "Food", Utensils],
              ] as const
            ).map(([v, n, Icon]) => (
              <button
                aria-label={n}
                title={n}
                aria-pressed={kind === v}
                key={v}
                onClick={() => {
                  search("");
                  filter(kind === v ? "" : v);
                  hide(false);
                  sheet.current
                    ?.querySelector(".drExplore")
                    ?.scrollIntoView({ block: "start" });
                }}
              >
                <Icon size={16} />
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
      {trip && tool && (
        <Suspense fallback={<p>Opening…</p>}>
          <TripTools
            suggestions={around}
            startTab={tool}
            close={() => open("")}
            t={trip}
            edit={editTrip}
            write={write}
          />
        </Suspense>
      )}
    </>
  );
}
