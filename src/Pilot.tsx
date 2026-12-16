import { useEffect, useState, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  bearing,
  profileFor,
  distances,
  snap,
  validFix,
  deviation,
} from "./navigation";
import { plan, road, type Road } from "./engine";
import { km, type Move, type Site } from "./holiday";
import { type Trip, money, time, load } from "./model";
import { call } from "./circuit";
import { directions, type Progress } from "./journey";
import { organicRoute, androidBridge } from "./organic";
import { prepared } from "./offline";
import Atlas from "./Atlas";
import Suggestions from "./Suggestions";
type Fix = {
  xy: number[];
  heading: number;
  accuracy: number;
  speed: number | null;
};
export default function Pilot({
  moves,
  t,
  p,
  save,
  write,
}: {
  moves: Move[];
  t: Trip;
  p: Progress;
  save: (p: Progress) => void;
  write: (t: Trip) => void;
}) {
  const [m, next] = moves,
    goal = m.to.xy,
    costing = profileFor(m.mode),
    supported = !!costing && goal.length === 2;
  const [fix, set] = useState<Fix>(),
    [route, apply] = useState<Road>(),
    [choices, options] = useState<Road[]>([]),
    [status, say] = useState("Waiting for GPS"),
    [paused, pause] = useState(false),
    [wide, expand] = useState(true),
    [voice, speak] = useState(false),
    [center, follow] = useState(0),
    [panel, review] = useState(false),
    [attempt, retry] = useState(0),
    [online, connect] = useState(navigator.onLine);
  const [gpsIssue, explain] = useState("");
  const [address, identify] = useState("");
  const reached = p.arrived === m.id,
    cacheKey = "directions-" + t.id;
  const progress = useRef(0),
    lastSpoken = useRef(""),
    lastRoute = useRef(0),
    errors = useRef(0),
    request = useRef<AbortController | null>(null);
  useEffect(() => {
    const change = () => {
      lastRoute.current = 0;
      connect(navigator.onLine);
    };
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  useEffect(() => {
    if (paused || reached) return;
    if (!navigator.geolocation) {
      explain("Location unavailable in this browser");
      return;
    }
    let id: number | undefined,
      expiry: number | undefined,
      generation = 0;
    function loseFix(message: string) {
      clearTimeout(expiry);
      request.current?.abort();
      lastRoute.current = 0;
      errors.current = 0;
      window.speechSynthesis?.cancel();
      set(undefined);
      explain(message);
    }
    function watch() {
      const current = ++generation;
      if (id !== undefined) navigator.geolocation.clearWatch(id);
      loseFix("");
      if (document.hidden) return;
      say("Waiting for location");
      id = navigator.geolocation.watchPosition(
        (v) => {
          if (current !== generation || document.hidden) return;
          const c = v.coords;
          if (!validFix(c.accuracy, v.timestamp)) {
            loseFix(
              Math.abs(Date.now() - v.timestamp) >= 20000
                ? "Location is out of date"
                : Number.isFinite(c.accuracy) && c.accuracy > 60
                  ? "Approximate location · ±" +
                    Math.ceil(c.accuracy).toLocaleString("en-IN") +
                    " m"
                  : "Precise location unavailable",
            );
            return;
          }
          clearTimeout(expiry);
          expiry = window.setTimeout(
            () => loseFix("Location is out of date"),
            Math.max(0, 20000 - (Date.now() - v.timestamp)),
          );
          explain("");
          const xy = [c.longitude, c.latitude];
          set((prev) => ({
            xy,
            accuracy: c.accuracy,
            speed: c.speed,
            heading:
              c.heading ??
              (prev && km(prev.xy, xy) > 0.008
                ? bearing(prev.xy, xy)
                : prev?.heading || 0),
          }));
        },
        (e) => {
          if (current !== generation || document.hidden) return;
          loseFix(
            e.code === 1
              ? "Location blocked · allow access in browser settings"
              : e.code === 3
                ? "Location request timed out"
                : "Device location unavailable",
          );
        },
        { enableHighAccuracy: true, maximumAge: 4000, timeout: 16000 },
      );
    }
    watch();
    document.addEventListener("visibilitychange", watch);
    return () => {
      generation++;
      clearTimeout(expiry);
      if (id !== undefined) navigator.geolocation.clearWatch(id);
      document.removeEventListener("visibilitychange", watch);
      request.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [paused, reached, attempt]);
  const d = useMemo(() => distances(route?.line || []), [route]);
  const match = useMemo(
    () =>
      fix && route ? snap(route.line, d, fix.xy, progress.current) : undefined,
    [route, fix],
  );
  const nearby =
    fix && goal.length === 2 && km(fix.xy, goal) < 0.1 && fix.accuracy <= 40;
  const off = match && match.offset > 0.065;
  useEffect(() => {
    if (paused || reached || !fix) return;
    if (!supported) {
      say("Timetable leg · check carrier directions");
      return;
    }
    if (nearby) {
      say("Near destination · confirm arrival");
      return;
    }
    if (route && match) {
      const result = deviation(
        match.offset,
        fix.accuracy,
        errors.current,
        lastRoute.current,
        Date.now(),
      );
      errors.current = result.misses;
      if (!off) {
        progress.current = Math.max(progress.current, match.along);
        say(online ? "Valhalla" : "Saved instructions · offline");
        return;
      }
      if (!result.reroute) {
        say("Checking route deviation");
        return;
      }
    }
    if (request.current && !request.current.signal.aborted) return;
    const key = JSON.stringify([m.id, goal, costing]);
    if (!online) {
      const stored = load<{ key: string; route: Road } | null>(cacheKey, null);
      const cached = road.safeParse(stored?.route);
      if (
        !route &&
        stored?.key === key &&
        cached.success &&
        snap(cached.data.line, distances(cached.data.line), fix.xy).offset <
          0.08
      )
        apply(cached.data);
      else if (!route) {
        let alive = true;
        prepared(t, m)
          .then((r) => {
            if (
              alive &&
              r &&
              snap(r.line, distances(r.line), fix.xy).offset < 0.08
            )
              apply(r);
          })
          .catch(() => {});
        say("Offline · rerouting unavailable");
        return () => {
          alive = false;
        };
      }
      say("Offline · rerouting unavailable");
      return;
    }
    if (Date.now() - lastRoute.current < 25000) return;
    const c = new AbortController();
    request.current = c;
    lastRoute.current = Date.now();
    say(route ? "Updating route…" : "Finding directions…");
    call(
      "route",
      {
        pts: [fix.xy, goal],
        costing,
        navigation: true,
        alternates: route ? 0 : 1,
      },
      c.signal,
    )
      .then((data) => {
        if (c.signal.aborted) return;
        const v = road.parse(data);
        if (
          !v.source.startsWith("Valhalla") ||
          !v.turns?.length ||
          km(v.line[0], fix.xy) > 0.2 ||
          km(v.line.at(-1)!, goal) > 0.3
        )
          throw Error();
        progress.current = 0;
        errors.current = 0;
        lastSpoken.current = "";
        options([
          v,
          ...(data.alternatives || [])
            .map((r: unknown) => road.parse(r))
            .filter((r: Road) => r.turns?.length),
        ]);
        apply(v);
        say("Valhalla");
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ key, route: v }));
        } catch {}
      })
      .catch(() => {
        if (!c.signal.aborted)
          say("Route unavailable · use external directions");
      })
      .finally(() => {
        if (request.current === c) request.current = null;
      });
  }, [fix, route, online, paused, reached, attempt]);
  const tracking = route && match && !off && !paused && !reached && !nearby;
  const left = tracking ? Math.max(0, d.at(-1)! - match.along) : undefined;
  const offlineLabel = online ? "" : "Offline · ";
  const turns = route?.turns || [];
  const turn = tracking
    ? turns.find((a) => d[a.at] > match.along + 0.008) || turns.at(-1)
    : undefined;
  const meters =
    turn && match
      ? Math.max(0, Math.round((d[turn.at] - match.along) * 1000))
      : 0;
  const seconds = tracking
    ? turns.reduce((s, v, i) => {
        const start = d[v.at],
          end = d[turns[i + 1]?.at] ?? d.at(-1)!;
        if (end <= match.along || end <= start) return s;
        return s + v.seconds * Math.min(1, (end - match.along) / (end - start));
      }, 0)
    : 0;
  const eta =
    left !== undefined && route
      ? time(
          Date.now() +
            1000 *
              (seconds || (60 * route.legs[0].min * left) / (d.at(-1) || 1)),
        )
      : "";
  useEffect(() => {
    if (!voice || !turn || document.hidden || !window.speechSynthesis) return;
    const id = turn.at + ":" + (meters < 100 ? "near" : "ahead");
    if (id !== lastSpoken.current) {
      lastSpoken.current = id;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(
        new SpeechSynthesisUtterance(
          (meters > 40 ? "In " + meters + " metres, " : "") + turn.text,
        ),
      );
    }
  }, [turn, voice, meters]);
  const [sites, show] = useState<Site[]>([]),
    [selected, select] = useState<Site>();
  const planned = useMemo(() => {
    if (!supported || t.q.estimatedRoad || m.id.startsWith("city-")) return;
    const road = m.label === "Return" ? t.r.home : t.out;
    if (!road || m.from.xy.length !== 2) return;
    const start = snap(road.line, distances(road.line), m.from.xy);
    if (start.offset > 0.4) return;
    return [start.point, ...road.line.slice(start.index)];
  }, [
    t.out,
    t.r.home,
    t.q.estimatedRoad,
    m.id,
    m.label,
    m.from.xy.join(),
    supported,
  ]);
  const preview = !!planned && !(route && match);
  const pins = [
    ...(preview ? [{ ...m.from, badge: "A", state: "main" }] : []),
    ...moves.slice(0, 7).map((a, i) => ({
      ...a.to,
      badge: String(i + 1),
      state: i ? "main" : "now",
    })),
    ...sites,
  ];
  const paths =
    route && match
      ? [
          {
            line: [...route.line.slice(0, match.index), match.point],
            color: "#839694",
          },
          {
            line: [match.point, ...route.line.slice(match.index)],
            color: "#0566d5",
          },
        ]
      : planned
        ? [{ line: planned, color: "#4934db" }]
        : [];
  const label = paused
    ? "Paused"
    : reached
      ? "Arrived"
      : nearby
        ? "Near destination"
        : turn
          ? (meters > 999
              ? (meters / 1000).toFixed(1) + " km"
              : meters + " m") +
            " · " +
            turn.text
          : gpsIssue || status;
  const balance = t.q.budget - plan(t.q, t.r, t.out, t.stops).total;
  useEffect(() => {
    if (!panel || !fix) return;
    const c = new AbortController();
    call("reverse", { xy: fix.xy }, c.signal)
      .then((rows) => {
        if (!c.signal.aborted) identify(rows[0]?.name || "");
      })
      .catch(() => identify(""));
    return () => c.abort();
  }, [panel, !!fix]);
  const content = (
    <section className={"pilot " + (wide ? "immersive" : "")}>
      <div className="pilotTop" role="status">
        <strong>
          {offlineLabel}
          {label}
        </strong>
        {wide && (
          <small>
            {turn?.street || m.mode} · {m.to.name}
          </small>
        )}
        {wide && !paused && !reached && (gpsIssue || preview) && (
          <small className="gpsHint">
            {preview ? "Planned route only. " : ""}
            {gpsIssue &&
              "Live guidance needs a fresh location within 60 m. Enable precise location on your device, then tap Retry GPS."}
          </small>
        )}
      </div>
      <div className="pilotMap">
        <Atlas
          pins={pins}
          paths={paths}
          heading={fix?.heading}
          pos={tracking ? match.point : fix?.xy}
          follow={!!fix && !paused && supported && !preview}
          recenter={center}
          choose={(a) => {
            select(a);
            review(true);
            expand(true);
          }}
          expand={() => expand(!wide)}
        />
      </div>
      <div className="pilotBar">
        <div>
          <b>
            {left !== undefined
              ? left.toFixed(1) + " km · ETA " + eta
              : m.to.name}
          </b>{" "}
          {wide && (
            <small>
              {money(balance)} planned balance · Next{" "}
              {next?.to.name || "Finish"}
            </small>
          )}
        </div>
        <div className="pilotBtns">
          <button onClick={() => expand(!wide)}>
            {wide ? "Details" : "Full navigation"}
          </button>
          <button onClick={() => follow(center + 1)}>Recenter</button>
          {wide && (
            <>
              <button
                onClick={() => {
                  pause(!paused);
                  lastRoute.current = 0;
                  if (!paused) set(undefined);
                }}
              >
                {paused ? "Resume" : "Pause"}
              </button>
              {"speechSynthesis" in window && (
                <button
                  onClick={() => {
                    if (voice) window.speechSynthesis.cancel();
                    speak(!voice);
                  }}
                >
                  {voice ? "Mute" : "Voice"}
                </button>
              )}
              <button onClick={() => review(!panel)}>Stops & nearby</button>
              <button
                onClick={() => {
                  lastRoute.current = 0;
                  retry(attempt + 1);
                  apply(undefined);
                }}
              >
                Retry GPS
              </button>
              {fix && supported && /Android/i.test(navigator.userAgent) && (
                <a
                  href={organicRoute(fix.xy, goal, m.to.name, m.mode)}
                  onClick={(e) => {
                    const bridge = androidBridge();
                    if (bridge) {
                      e.preventDefault();
                      void bridge
                        .open({
                          route: organicRoute(fix.xy, goal, m.to.name, m.mode),
                        })
                        .catch(() =>
                          alert(
                            "Organic Maps unavailable. Install it and download regional maps first.",
                          ),
                        );
                    }
                  }}
                >
                  Organic Maps ↗
                </a>
              )}
              <a href={directions(m, true)} target="_blank" rel="noreferrer">
                Google Maps ↗
              </a>
              <button onClick={() => save({ ...p, active: false })}>
                End navigation
              </button>
            </>
          )}
          {wide && !reached && (
            <button
              onClick={() => {
                save({ ...p, arrived: m.id });
                expand(false);
              }}
            >
              Confirm arrival
            </button>
          )}
        </div>
      </div>
      {wide &&
        choices.length > 1 &&
        fix &&
        route &&
        match &&
        match.along < 0.08 &&
        (!fix.speed || fix.speed < 1.4) && (
          <div className="pilotBtns">
            {choices.map((v, i) => (
              <button
                key={i}
                disabled={v === route}
                onClick={() => {
                  progress.current = 0;
                  lastSpoken.current = "";
                  apply(v);
                  try {
                    localStorage.setItem(
                      cacheKey,
                      JSON.stringify({
                        key: JSON.stringify([m.id, goal, costing]),
                        route: v,
                      }),
                    );
                  } catch {}
                }}
              >
                Route {i + 1} · {v.legs[0].km.toFixed(1)} km ·{" "}
                {Math.round(v.legs[0].min)} min
              </button>
            ))}
          </div>
        )}
      <Suggestions
        address={address}
        t={t}
        pending={moves}
        p={p}
        fix={fix}
        route={route}
        at={match?.index || 0}
        open={panel && wide}
        selected={selected}
        show={show}
        close={() => {
          review(false);
          select(undefined);
        }}
        write={write}
      />
    </section>
  );
  return wide ? createPortal(content, document.body) : content;
}
