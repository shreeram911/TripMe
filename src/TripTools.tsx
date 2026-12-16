import Research from "./Research";
import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  Compass,
  ChartPie,
  Route,
  Sparkles,
  Map as MapIcon,
  List,
  ChevronDown,
  ChevronRight,
  X,
  Ellipsis,
  CalendarDays,
  Car,
  PanelRightClose,
  PanelRightOpen,
  PanelLeftOpen,
  PanelLeftClose,
  Clock,
} from "lucide-react";
import {
  Quality,
  Compare,
  Details,
  StopCard,
  Metrics,
  Timeline,
  Budget,
  allStops,
} from "./Panels";
import { totals, direct, chooseOne, optimise, feasible } from "./decisions";
import { score, transit } from "./engine";
import "./workspace.css";
import Savings from "./Savings";
import { requestGoal } from "./goals";
import { useState as state, lazy, Suspense } from "react";
import {
  type Trip,
  money,
  time,
  hours,
  mapLink,
  change,
  calendar,
  download,
} from "./model";
import {
  plan,
  split,
  length,
  duration,
  type Candidate,
  type Input,
} from "./engine";
import { z } from "zod";
import { Group, Memories } from "./Extras";
import { Live, Links } from "./Live";
import { City } from "./City";
import { journey, fresh, outstanding, type Progress } from "./journey";
import { holiday, dedupe, type Site, destination } from "./holiday";
import { load, persist } from "./model";
import "./travel.css";
const Pilot = lazy(() => import("./Pilot"));
const LocalMap = lazy(() => import("./LocalMap"));
import { OpenAI } from "./OpenAI";
const MapView = lazy(() => import("./Map"));
const api = async (payload: object) => {
  const r = await fetch("/api/travel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw Error();
  return r.json();
};
export default function TripTools({
  startTab,
  close,
  t,
  write: saveTrip,
  suggestions,
  edit,
}: {
  suggestions: Site[];
  startTab: string;
  close: () => void;
  t: Trip;
  write: (t: Trip) => void;
  edit: (q: Input) => void;
}) {
  const { q, r, stops } = t,
    p = plan(q, r, t.out, stops);
  const isCity = holiday(q),
    storage = "journey-" + t.id;
  const [progress, record] = state<Progress>(() => load(storage, fresh)),
    [day, pick] = state(1),
    [cityFilter, chooseCity] = state("Visits"),
    [site, focusSite] = state<Site>();
  const moves = journey(t),
    current = outstanding(moves, progress)[0];
  const saveProgress = (v: Progress) => {
    if (!v.active) show("Itinerary");
    persist(storage, v);
    record(v);
  };
  const [tab, show] = state(startTab),
    [msg, say] = state(""),
    [pending, wait] = state(false),
    [pos, locate] = state<number[]>(),
    [saving, saveGoal] = state<{ goal: number; message: string }>(),
    [preview, propose] = state<Trip>(),
    [links, results] = state<{ title: string; url: string }[]>([]);
  function write(v: Trip) {
    const ids = journey(v).map((m) => m.id);
    const locked = (t.locked || []).filter((n) =>
      t.stops.some((a) => a.name === n),
    );
    if (
      locked.some((n) => !v.stops.some((a) => a.name === n)) ||
      [
        ...progress.done,
        ...progress.skipped,
        ...(progress.arrived ? [progress.arrived] : []),
      ].some((id) => !ids.includes(id))
    ) {
      say("This would remove a locked or visited stop.");
      return;
    }
    saveTrip(v);
  }
  const start = () => {
    if (
      !progress.active &&
      p.events[0].at > Date.now() + 60000 &&
      !confirm(
        "Departure scheduled for " +
          time(p.events[0].at) +
          " IST. Start early?",
      )
    )
      return;
    saveProgress({ ...progress, active: true });
    show("Live");
  };
  const cityDay =
    tab === "Live" && current?.id.startsWith("city-")
      ? p.city?.moves.find((a) => a.id === current.id)?.day || day
      : day;
  const localMoves = p.city?.moves.filter((m) => m.day === cityDay) || [];
  const cityView =
    isCity &&
    !(tab === "Live" && current && !current.id.startsWith("city-")) &&
    tab !== "Itinerary";
  const sites = dedupe([
    ...localMoves.flatMap((m) => [m.from, m.to]),
    ...(site ? [site] : []),
    ...(tab === "Discover" || !localMoves.length ? r.guide || [] : []),
  ]);
  useEffect(() => {
    if (!isCity || r.guide) return;
    const c = new AbortController();
    void destination(
      r.base.line.at(-1)!,
      async (type, args) => {
        const res = await fetch("/api/travel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, ...args }),
          signal: c.signal,
        });
        if (!res.ok) throw Error();
        return res.json();
      },
      c.signal,
    )
      .then((v) => {
        if (!c.signal.aborted) write({ ...t, r: { ...r, ...v } });
      })
      .catch(() => {});
    return () => c.abort();
  }, [t]);
  const patch = (v: Partial<Trip>) => write({ ...t, ...v });
  const spent = t.expenses.reduce((a, b) => a + b.amount, 0),
    n = q.people + q.children;
  const ranked = [...r.options]
    .filter((a) => a.add <= q.detour && a.minutes + a.delay <= q.extra)
    .sort(
      (a, b) =>
        Number(b.kind === q.interest) - Number(a.kind === q.interest) ||
        a.delay - b.delay,
    );
  const timeline = (
    <>
      <h3>Journey timeline · IST</h3>
      <p>
        Check tyres, range, weather and documents before leaving. Break
        locations and stays need confirmation.
      </p>
      <div className="timeline">
        {p.events.map((e, i) => (
          <p key={i}>
            <b>{time(e.at)}</b>
            {e.label} {e.minutes > 0 ? " · " + hours(e.minutes) : ""}
          </p>
        ))}
      </div>
    </>
  );
  const budget = (
    <>
      <h3>Estimated costs · {money(p.total)}</h3>
      <p>
        {money(p.total / n)} each · {p.energy.toFixed(1)}{" "}
        {q.mode === "EV" ? "kWh" : "L"} · {p.days - 1} nights. Unpriced items
        use your allowances.
      </p>
      {Object.entries(p.costs).map(([k, v]) => (
        <div key={k}>
          {k} · {money(v)}
          <meter aria-label={k} value={v} max={p.total || 1} />
        </div>
      ))}
    </>
  );
  async function ask(message: string) {
    say("");
    wait(true);
    propose(undefined);
    saveGoal(undefined);
    try {
      let v = { ...q },
        list = [...stops],
        source = "Local rule";
      if (
        /karnataka|district|free this|near me|weekend|explore all/i.test(
          message,
        )
      ) {
        persist("regionPrompt", message);
        location.hash = "regions";
        return;
      }
      if (
        isCity &&
        /food|hotel|what|sight|visit|special|explore|places/i.test(message)
      ) {
        chooseCity(
          /food/i.test(message)
            ? "Food"
            : /hotel/i.test(message)
              ? "Stay"
              : "Visits",
        );
        switchTo("Discover");
        return;
      }
      if (/research|search|information about/i.test(message)) {
        switchTo("Nearby");
        void search(message + " " + q.to);
        return;
      }
      if (/compare/i.test(message)) {
        if (isCity) {
          switchTo("Itinerary");
          return;
        }
        setCompare(true);
        return;
      }
      if (/explain/i.test(message))
        return say(
          allStops(t).length
            ? allStops(t)
                .map(
                  (a) =>
                    a.name +
                    " · " +
                    a.kind +
                    ", " +
                    a.add.toFixed(1) +
                    " km vs direct, " +
                    a.minutes +
                    " min planned.",
                )
                .join(" ")
            : "Direct has no sightseeing detours. Compare to see alternatives.",
        );
      if (/return stops|return route/i.test(message)) {
        if (!t.r.home)
          return say("Add a return date to research the way home.");
        back(true);
        switchTo("Discover");
        return;
      }
      if (/waterfall|viewpoint|hidden gem/i.test(message)) {
        const desired = /waterfall/i.test(message) ? "Waterfall" : "Nature";
        const found = t.r.options.find(
          (a) => a.kind === desired && !t.stops.some((b) => a.name === b.name),
        );
        if (!found)
          return say(
            "No additional measured " +
              desired +
              " stops in this corridor. Widen the search in Edit trip.",
          );
        list.push(found);
      } else if (/cheaper hotel/i.test(message)) {
        switchTo("Nearby");
        void search("budget hotels " + q.to);
        return;
      } else if (
        /reduce.*time|faster|optimise time|fastest|save time/i.test(message)
      ) {
        const d = direct(t);
        const next = totals(d);
        if (next.drive + next.sight + next.rest >= p.drive + p.sight + p.rest)
          return say(
            "No faster direct journey found. Compare available routes.",
          );
        if (q.must)
          return say(
            "The direct route would skip your required stop. Compare routes to review alternatives.",
          );
        propose({ ...d, history: [...t.history, message] });
        say(
          "Direct travel saves " +
            hours(p.drive + p.rest + p.sight - next.drive - next.rest) +
            " across both journeys, including visits and breaks.",
        );
        return;
      } else if (
        !/(?:set|reduce|cut|lower|change) (?:my |the )?budget.*\d/i.test(
          message,
        ) &&
        /reduce|optimis|optimiz|save|cut cost|cheaper|lower cost|spend less|shorten|under ₹/i.test(
          message,
        )
      ) {
        panel.current?.scrollTo(0, 0);
        saveGoal({ goal: requestGoal(t, message), message });
        return;
      } else if (/expense|breakdown|how much|calculate cost/i.test(message)) {
        switchTo("Budget");
        return;
      } else {
        const amount = message.replaceAll(",", "").match(/budget.*?(\d+)/i),
          clock = message.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
        if (amount)
          v.budget =
            /reduce|less|cut|lower/i.test(message) && !/\bto\b/i.test(message)
              ? Math.max(0, v.budget - +amount[1])
              : +amount[1];
        else if (clock && +clock[1] <= 12 && +(clock[2] || 0) < 60)
          v.time =
            String((+clock[1] % 12) + (/pm/i.test(clock[3]) ? 12 : 0)).padStart(
              2,
              "0",
            ) +
            ":" +
            (clock[2] || "00");
        else if (/avoid night/i.test(message)) v.night = true;
        else if (/remove all|direct/i.test(message)) list = [];
        else if (/add.*stop/i.test(message))
          list = [
            ...new Map([...list, ...ranked].map((a) => [a.name, a])).values(),
          ].slice(0, list.length + 1);
        else {
          const a = await api({
            type: "assistant",
            message,
            context: JSON.stringify({
              budget: q.budget,
              estimated: p.total,
              remaining: q.budget - p.total,
              travellers: n,
              interests: q.interests || [q.interest],
              from: q.from,
              to: q.to,
              maxExtra: q.extra,
              mode: q.mode,
              time: q.time,
              choices: r.options.map((a) => a.name),
              selected: stops.map((a) => a.name),
              history: t.history.slice(-2),
            }),
          });
          source = "AI proposal";
          if (a.budget !== undefined) v.budget = a.budget;
          if (a.time) v.time = a.time;
          if (typeof a.night === "boolean") v.night = a.night;
          const found = r.options.find((s) => s.name === a.stop);
          if (a.action === "remove")
            list = list.filter((s) => s.name !== a.stop);
          if (
            a.action === "add" &&
            found &&
            !list.some((a) => a.name === found.name)
          )
            list.push(found);
        }
      }
      if (JSON.stringify([v, list]) === JSON.stringify([q, stops]))
        return say("No matching change available.");
      propose({
        ...(await change(t, list, v)),
        history: [...t.history, source + " · " + message],
      });
    } catch {
      say(
        "I couldn’t prepare this change. Try “reduce”, “leave at 8 am” or “compare routes”. Custom edits need an AI provider and new detours need road data.",
      );
    } finally {
      wait(false);
    }
  }
  const [returning, back] = state(false),
    [focus, highlight] = state<Candidate>(),
    [kind, filter] = state("All"),
    [km, distance] = state(100),
    [minutes, visit] = state(180),
    [limit, cap] = state(10000),
    [compare, setCompare] = state(false),
    [alternate, overlay] = state<Trip>(),
    [full, expand] = state(false),
    [left, fold] = state(false),
    [right, hide] = state(false),
    [height, resize] = state(isCity || progress.active ? 68 : 48),
    [menu, more] = state(false);
  const panel = useRef<HTMLDivElement>(null),
    drag = useRef(0);
  const mobile = () => innerWidth < 850;
  const options = returning ? t.r.returnOptions || [] : r.options,
    selected = returning ? t.r.returnStops || [] : stops;
  const zero = direct(t),
    baseline = totals(zero);
  const list = [
    ...selected,
    ...options.filter((a) => !selected.some((s) => s.name === a.name)),
  ].filter(
    (a) =>
      selected.some((b) => b.name === a.name) ||
      ((kind === "All" || a.kind === kind) &&
        a.add <= km &&
        a.minutes <= minutes &&
        totals(chooseOne(zero, a, returning)).total - baseline.total <= limit),
  );
  const tabs = ["Discover", "Itinerary", "Budget", "Assistant"],
    icons = [Compass, CalendarDays, ChartPie, Sparkles];
  const tools = ["Packing", "Journal", "Nearby", "Live", "Export"];
  function switchTo(name: string) {
    if (name === "Live" && !progress.active) return start();
    if (name === "Savings") {
      switchTo("Assistant");
      void ask("reduce");
      return;
    }
    show(name);
    fold(false);
    expand(false);
    more(false);
    highlight(undefined);
    say("");
    propose(undefined);
    saveGoal(undefined);
    locate(undefined);
    if (mobile()) resize(name === "Itinerary" ? 48 : 74);
  }
  async function search(name: string) {
    say("Searching…");
    results([]);
    try {
      const data = z
        .array(
          z.object({ title: z.string(), url: z.url({ protocol: /^https$/ }) }),
        )
        .parse(await api({ type: "search", name }));
      results(data);
      say(
        data.length
          ? "Source links · check rates directly"
          : "No matching results",
      );
    } catch {
      say("Search unavailable. Use the map links.");
    }
  }
  function select(a: Candidate, b = returning) {
    switchTo("Discover");
    back(b);
    highlight(a);
    if (mobile()) resize(55);
  }
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [tab, focus, returning, site, day, progress]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        expand(false);
        more(false);
        setCompare(false);
        overlay(undefined);
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const gps = () =>
    navigator.geolocation.getCurrentPosition(
      (a) => locate([a.coords.longitude, a.coords.latitude]),
      () => say("Location not available. Check browser permission."),
    );
  const stopList = (
    <>
      {list.map((a, i) => (
        <StopCard
          key={a.name}
          t={t}
          index={i}
          a={a}
          back={returning}
          open={() => select(a)}
        />
      ))}
      {!list.length && (
        <p>
          {transit(q)
            ? "Check your destination with Nearby."
            : "No measured stops match these filters. Try another corridor or provider."}
        </p>
      )}
    </>
  );
  return (
    <div className="workspace toolDrawer" role="dialog" aria-label="Trip tools">
      <div className="toolHead">
        <button onClick={close}>← Directions</button>
        <button onClick={() => edit(q)}>Edit as new trip</button>
        {!isCity && <button onClick={() => setCompare(true)}>Compare</button>}
      </div>
      <div className="toolHead">
        {tools.map((n) => (
          <button key={n} onClick={() => switchTo(n)}>
            {n}
          </button>
        ))}
      </div>
      {((tab === "Live" && current) || cityView) && (
        <div className="toolMap">
          <Suspense fallback={null}>
            {tab === "Live" && current ? (
              <Pilot
                key={current.id + current.mode + current.to.xy.join()}
                t={t}
                p={progress}
                save={saveProgress}
                write={write}
                moves={outstanding(moves, progress)}
              />
            ) : cityView ? (
              <LocalMap
                sites={sites}
                moves={localMoves}
                current={progress.active ? current?.id : undefined}
                done={progress.done}
                choose={(a) => {
                  switchTo("Discover");
                  focusSite(a);
                }}
                pos={pos}
                expand={() => expand(!full)}
              />
            ) : null}
          </Suspense>
        </div>
      )}
      <div className="drawer">
        <div className="tabbar">
          {tabs.map((a, i) => {
            const Icon = icons[i];
            return (
              <button
                key={a}
                aria-pressed={tab === a}
                onClick={() => switchTo(a)}
              >
                <Icon size={18} />
                {a === "Assistant" ? "AI Assistant" : a}
              </button>
            );
          })}
        </div>
        <div ref={panel} className="scroll">
          {msg && (
            <p className="notice" role="status">
              {msg}
            </p>
          )}
          {isCity && (tab === "Discover" || tab === "Itinerary") && (
            <City
              initialKind={cityFilter}
              t={t}
              write={write}
              day={day}
              pick={pick}
              site={site}
              focus={focusSite}
              schedule={tab === "Itinerary"}
              start={start}
            />
          )}
          {!isCity &&
            tab === "Discover" &&
            (focus ? (
              <Details
                key={focus.name}
                a={focus}
                back={returning}
                t={t}
                close={() => highlight(undefined)}
                focus={() => {
                  if (mobile()) resize(20);
                  highlight({ ...focus });
                }}
                write={write}
              />
            ) : (
              <>
                <h3>Along the way</h3>
                {r.home && (
                  <div className="chips">
                    {["Outbound", "Return"].map((a, i) => (
                      <button
                        key={a}
                        aria-pressed={returning === !!i}
                        onClick={() => {
                          back(!!i);
                          filter("All");
                        }}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                )}
                <details>
                  <summary>
                    <SlidersHorizontal size={16} /> Filter · {list.length}{" "}
                    places
                  </summary>
                  <label>
                    Category
                    <select
                      value={kind}
                      onChange={(e) => filter(e.target.value)}
                    >
                      {["All", ...new Set(options.map((a) => a.kind))].map(
                        (a) => (
                          <option key={a}>{a}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Extra km · {km}
                    <input
                      type="range"
                      min="0"
                      max="200"
                      value={km}
                      onChange={(e) => distance(+e.target.value)}
                    />
                  </label>
                  <label>
                    Visit minutes · {minutes}
                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={minutes}
                      onChange={(e) => visit(+e.target.value)}
                    />
                  </label>
                  <label>
                    Extra allowance ₹
                    <input
                      type="number"
                      min="0"
                      value={limit}
                      onChange={(e) => cap(+e.target.value)}
                    />
                  </label>
                  <p>Includes selected places. Ratings unavailable.</p>
                </details>
                <p>Individual changes vs direct · excludes unknown fees.</p>
                {stopList}
                <Quality t={t} />
              </>
            ))}
          {!isCity && tab === "Itinerary" && (
            <>
              <h3>Itinerary · IST</h3>
              <button className="primary" onClick={start}>
                Start My Trip
              </button>
              <Timeline t={t} write={write} onStop={select} />
            </>
          )}
          {tab === "Itinerary" && (
            <details>
              <summary>Google Maps · {moves.length} legs</summary>
              {moves.map((m) => (
                <article className="cityCard" key={m.id}>
                  <b>
                    {m.from.name} → {m.to.name}
                  </b>
                  <Links m={m} />
                </article>
              ))}
            </details>
          )}
          {tools.includes(tab) && <h3>{tab}</h3>}
          {tab === "Budget" && (
            <>
              <div className="grid">
                <div>
                  <Budget t={t} write={write} />
                  <Group t={t} save={patch} />
                </div>
                <div className="panel">
                  <h3>Actual spend · {money(spent)}</h3>
                  {spent > q.budget && (
                    <div className="warn">
                      Actual expenses exceed your budget
                    </div>
                  )}
                  <p>
                    {money(q.budget - spent)} remaining · Equal shares{" "}
                    {split(spent, n).map(money).join(", ")}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      patch({
                        expenses: [
                          ...t.expenses,
                          {
                            title: String(f.get("title")),
                            amount: Number(f.get("amount")),
                            paid: String(f.get("paid")),
                          },
                        ],
                      });
                      e.currentTarget.reset();
                    }}
                  >
                    <input required name="title" placeholder="Expense" />
                    <input
                      required
                      name="amount"
                      type="number"
                      min=".01"
                      step=".01"
                      placeholder="₹"
                    />
                    <input required name="paid" placeholder="Paid by" />
                    <button>Add expense</button>
                  </form>
                  {t.expenses.map((a, i) => (
                    <div key={i} className="row">
                      {a.title} · {a.paid} · {money(a.amount)}
                      <button
                        onClick={() =>
                          patch({
                            expenses: t.expenses.filter((b) => b !== a),
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          {tab === "Packing" && (
            <div className="panel">
              <h3>Before you go</h3>
              {[
                "ID and driving documents",
                "Vehicle and tyre check",
                "Water and snacks",
                "Phone charger",
                "First-aid kit",
                ...t.packing,
              ].map((a, i) => (
                <p key={i}>
                  <label>
                    <input
                      type="checkbox"
                      checked={t.done.includes(a)}
                      onChange={() =>
                        patch({
                          done: t.done.includes(a)
                            ? t.done.filter((b) => a !== b)
                            : [...t.done, a],
                        })
                      }
                    />
                    {a}
                  </label>
                </p>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  patch({
                    packing: [
                      ...t.packing,
                      String(new FormData(e.currentTarget).get("item")),
                    ],
                  });
                  e.currentTarget.reset();
                }}
              >
                <input name="item" required placeholder="Pack something else" />
                <button>Add item</button>
              </form>
            </div>
          )}
          {tab === "Journal" && <Memories id={t.id} />}
          {tab === "Journal" && (
            <label>
              Travel journal · autosaved locally
              <textarea
                rows={10}
                value={t.journal}
                onChange={(e) => patch({ journal: e.target.value })}
              />
            </label>
          )}
          {tab === "Nearby" && (
            <>
              <h3>Check around {q.to}</h3>
              {q.diet && (
                <a
                  href={mapLink(q.diet + " food near " + q.to)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Find {q.diet} food ↗
                </a>
              )}
              {r.services?.length ? (
                <details>
                  <summary>Nearby services · {r.services.length}</summary>
                  {r.services.map((s, i) => (
                    <p key={i}>
                      <a
                        href={mapLink(s.xy[1] + "," + s.xy[0])}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {s.name} ↗
                      </a>
                      {s.kind} · {s.hours || "Hours unknown"}
                    </p>
                  ))}
                </details>
              ) : null}
              <div className="grid">
                {[
                  "Hotels with parking",
                  "Vegetarian restaurants",
                  "Local food",
                  "Fuel stations",
                  "EV chargers",
                  "Bus stations",
                  "Railway stations",
                  "Hospitals",
                  "Public toilets",
                  "Parking",
                ].map((n) => (
                  <a
                    key={n}
                    className="panel"
                    href={mapLink(n + " near " + q.to + " India")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {n} ↗
                  </a>
                ))}
              </div>
              <p>
                External map searches. Check hours, pricing and availability
                with providers.
              </p>
              <div className="chips">
                {["search", "videos"].map((type) => (
                  <button
                    key={type}
                    onClick={async () => {
                      results([]);
                      say("Searching…");
                      try {
                        results(
                          z
                            .array(
                              z.object({
                                title: z.string(),
                                url: z.url({ protocol: /^https$/ }),
                              }),
                            )
                            .parse(
                              await api({
                                type,
                                name: q.to + " India travel guide",
                              }),
                            ),
                        );
                        say("Provider results");
                      } catch {
                        say("Provider unavailable. Use the external links.");
                      }
                    }}
                  >
                    {type === "search"
                      ? "Search travel guides"
                      : "Find travel videos"}
                  </button>
                ))}
                <a
                  href={
                    "https://www.youtube.com/results?search_query=" +
                    encodeURIComponent(q.to + " travel")
                  }
                >
                  YouTube ↗
                </a>
              </div>
              {links.map((a) => (
                <a key={a.url} href={a.url} rel="noreferrer" target="_blank">
                  {a.title} ↗
                </a>
              ))}
            </>
          )}
          {tab === "Assistant" && (
            <div className="panel">
              {saving && (
                <Savings
                  t={t}
                  goal={saving.goal}
                  assistant
                  cancel={() => saveGoal(undefined)}
                  apply={(v) => {
                    write({ ...v, history: [...t.history, saving.message] });
                    saveGoal(undefined);
                    say("Savings applied. Your group budget is unchanged.");
                  }}
                />
              )}
              <OpenAI
                key={t.id + p.arrival}
                place={
                  q.from +
                  " to " +
                  q.to +
                  " by " +
                  q.mode +
                  ", arriving " +
                  time(p.arrival) +
                  " IST. " +
                  n +
                  " travellers. Interests: " +
                  (q.interests || [q.interest]).join(", ") +
                  ". Remaining planned budget " +
                  money(q.budget - p.total) +
                  ". Suggest nearby sights and food within " +
                  q.extra +
                  " extra minutes. Flag unknown prices."
                }
              />
              <Research
                t={t}
                sites={
                  isCity ? r.guide || [] : dedupe([...ranked, ...suggestions])
                }
              />
              <h3>Revise your trip</h3>
              <p>
                Preview route, time and spending changes. More requests use a
                configured AI provider.
              </p>
              <div className="chips">
                {[
                  "Reduce trip by ₹2,000",
                  "Reduce to my budget",
                  "Save time",
                  "Find waterfalls",
                  "Discover return stops",
                  "Compare routes",
                  "Find cheaper hotels",
                  "Research destination",
                  "Avoid night driving",
                  "Explain this route",
                ].map((x) => (
                  <button key={x} disabled={pending} onClick={() => ask(x)}>
                    {x}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(String(new FormData(e.currentTarget).get("prompt")));
                }}
              >
                <input
                  required
                  name="prompt"
                  maxLength={500}
                  placeholder="What would you change?"
                />
                <button disabled={pending}>Preview changes</button>
              </form>
              {preview && (
                <div>
                  <p>
                    Rooms {money(preview.q.room)} / night · meals{" "}
                    {money(preview.q.food)} each / day · Budget{" "}
                    {money(preview.q.budget)} · Depart {preview.q.time} · Avoid
                    night {preview.q.night ? "yes" : "no"} ·{" "}
                    {allStops(preview)
                      .map((a) => a.name)
                      .join(", ") || "Direct"}{" "}
                    · Estimate{" "}
                    {money(
                      plan(preview.q, preview.r, preview.out, preview.stops)
                        .total,
                    )}
                  </p>
                  <button
                    onClick={() => {
                      write(preview);
                      propose(undefined);
                      saveGoal(undefined);
                    }}
                  >
                    Apply changes
                  </button>
                </div>
              )}
              {t.history.map((h, i) => (
                <p key={i}>{h}</p>
              ))}
            </div>
          )}
          {tab === "Live" && (
            <>
              <Live
                t={t}
                save={saveProgress}
                progress={progress}
                change={() => {
                  if (isCity && current?.id.startsWith("city-"))
                    focusSite(current.to);
                  switchTo("Discover");
                }}
                replan={(names) => {
                  const visited = moves
                    .filter(
                      (m) =>
                        m.id.startsWith("city-") &&
                        progress.done.includes(m.id) &&
                        !["Stay", "Food", "Terminal", "Fuel"].includes(
                          m.to.kind,
                        ),
                    )
                    .map((m) => m.to.name);
                  const localPicks = [
                    ...new Set([...visited, ...(q.localPicks || [])]),
                  ].filter((n) => !names.includes(n));
                  patch({
                    q: {
                      ...q,
                      localPicks,
                      omit: [...new Set([...(q.omit || []), ...names])],
                    },
                  });
                  pick(cityDay);
                  switchTo("Itinerary");
                }}
                write={write}
              />
              <p>
                One location fix at a time. No background tracking. Replanning
                creates a new trip.
              </p>
              <div className="chips">
                <button
                  onClick={() =>
                    navigator.geolocation.getCurrentPosition(
                      (a) => locate([a.coords.longitude, a.coords.latitude]),
                      () => say("Location unavailable"),
                    )
                  }
                >
                  Locate me
                </button>
                {pos && (
                  <>
                    <button onClick={() => locate(undefined)}>
                      Clear position
                    </button>
                    <button
                      onClick={() =>
                        edit({ ...q, from: [pos[1], pos[0]].join(",") })
                      }
                    >
                      Replan from here
                    </button>
                  </>
                )}
              </div>
              {stops.map((a) => (
                <button
                  key={a.name}
                  onClick={() =>
                    patch({
                      done: t.done.includes(a.name)
                        ? t.done.filter((b) => b !== a.name)
                        : [...t.done, a.name],
                    })
                  }
                >
                  {t.done.includes(a.name) ? "Visited" : "Mark visited"} ·{" "}
                  {a.name}
                </button>
              ))}
            </>
          )}
          {tab === "Export" && (
            <>
              <div className="chips">
                <button onClick={() => print()}>Print / PDF</button>
                <button onClick={() => calendar(t)}>Calendar</button>
                <button
                  onClick={() => download("TripMe.json", JSON.stringify(t))}
                >
                  Trip JSON
                </button>
                <button
                  onClick={() =>
                    download("Expenses.json", JSON.stringify(t.expenses))
                  }
                >
                  Expense report
                </button>
                <button
                  onClick={async () => {
                    const text = p.events
                      .map((e) => time(e.at) + " " + e.label)
                      .join("\n");
                    try {
                      if (navigator.share) await navigator.share({ text });
                      else {
                        await navigator.clipboard.writeText(text);
                        say("Copied schedule");
                      }
                    } catch {
                      say("Sharing cancelled or unavailable");
                    }
                  }}
                >
                  Share schedule
                </button>
              </div>
              {timeline}
              {budget}
              <p>
                {t.out.source} · {t.out.at} · © OpenStreetMap contributors ·
                openstreetmap.org/copyright
              </p>
            </>
          )}
        </div>
      </div>
      {compare && (
        <div
          className="veil"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCompare(false);
              overlay(undefined);
            }
          }}
        >
          <Compare
            t={t}
            write={write}
            hover={overlay}
            close={() => {
              setCompare(false);
              overlay(undefined);
              switchTo("Itinerary");
            }}
          />
        </div>
      )}
    </div>
  );
}
