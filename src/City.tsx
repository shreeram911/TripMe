import Research from "./Research";
import { profileFor } from "./navigation.ts";
import dishes from "./dishes.json";
import { useEffect, useRef, useState } from "react";
import { type Trip, money, time, hours, mapLink } from "./model";
import {
  destination,
  dedupe,
  type Site,
  roomQuote,
  sight,
  km,
  modesLocal,
  holiday,
  fare,
} from "./holiday";
import { plan, transit, road, type Input } from "./engine";
import { gallery, Credit } from "./Guide";
import { view, journey } from "./journey";
import { Links } from "./Live";
export function PlaceInfo({
  a,
  hotel,
  rows = [],
  action,
}: {
  a: Site;
  hotel?: Site;
  rows?: Site[];
  action?: React.ReactNode;
}) {
  const [text, set] = useState(""),
    photo = gallery[a.name];
  const near = rows
    .filter((b) => b.name !== a.name && km(b.xy, a.xy) < 3)
    .sort((x, y) => km(x.xy, a.xy) - km(y.xy, a.xy));
  return (
    <article className="cityCard">
      {photo && (
        <>
          <img src={"/" + photo.path} className="cityPhoto" alt={a.name} />
          <Credit name={a.name} />
        </>
      )}
      <small>
        {a.area} · {a.kind}{" "}
        {hotel &&
          " · " + km(a.xy, hotel.xy).toFixed(1) + " km direct from stay"}
      </small>
      <h3>{a.name}</h3>
      {a.description && (
        <p>
          {a.description}{" "}
          <a href={a.article} target="_blank" rel="noreferrer">
            Wikipedia ↗
          </a>
        </p>
      )}
      {action}
      <details>
        <summary>Place details & sources</summary>
        <p>
          {a.address} {a.hours || "Hours unverified"} ·{" "}
          {a.price || "Price unconfirmed"}{" "}
          {a.date && " · Listing edited " + a.date}
        </p>
        <p>
          {sight(a) ? "Allow " + (a.minutes || 60) + " min. " : ""}
          {near.some(sight)
            ? "Combine with " +
              near
                .filter(sight)
                .slice(0, 2)
                .map((b) => b.name)
                .join(" and ") +
              ". "
            : ""}
          {near.find((b) => b.kind === "Food")?.name &&
            "Nearby food · " + near.find((b) => b.kind === "Food")!.name}
        </p>
        <button
          onClick={async () => {
            set("Looking up the article…");
            try {
              const r = await fetch("/api/travel", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: "article", name: a.name }),
              });
              const v = await r.json();
              set(v.text || "No matching article.");
            } catch {
              set("Article unavailable.");
            }
          }}
        >
          Research this place
        </button>
        <p>{text}</p>
        <div className="chips">
          {a.kind === "Stay" && (
            <a
              href={
                "https://www.booking.com/searchresults.html?ss=" +
                encodeURIComponent(a.name + " " + (a.area || a.address || ""))
              }
              target="_blank"
              rel="noreferrer"
            >
              Check availability ↗
            </a>
          )}
          {a.source && (
            <a href={a.source} rel="noreferrer" target="_blank">
              Source ↗
            </a>
          )}
          <a target="_blank" rel="noreferrer" href={view(a)}>
            Google Maps ↗
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={mapLink(a.name + " " + (a.area || ""))}
          >
            Check reviews ↗
          </a>
          <a
            href={
              "https://www.youtube.com/results?search_query=" +
              encodeURIComponent(a.name + " travel")
            }
            target="_blank"
            rel="noreferrer"
          >
            Videos ↗
          </a>
        </div>
        <small>
          Retrieved {a.checked?.slice(0, 10) || "locally"} · Verify tickets,
          parking, reviews and availability.
        </small>
      </details>
    </article>
  );
}
export function City({
  t,
  write,
  day,
  pick,
  site,
  focus,
  schedule,
  start,
  initialKind,
}: {
  t: Trip;
  write: (v: Trip) => void;
  day: number;
  pick: (n: number) => void;
  site?: Site;
  focus: (v?: Site) => void;
  schedule: boolean;
  start: () => void;
  initialKind: string;
}) {
  const { r, q } = t,
    p = plan(q, r, t.out, t.stops),
    city = p.city,
    rows = r.guide || [],
    [kind, filter] = useState(initialKind),
    [count, more] = useState(10),
    [status, set] = useState(""),
    [sortStay, byCost] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => pending.current?.abort(), [t, day]);
  const [searching, busy] = useState(false);
  const refresh = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    busy(false);
    return () => refresh.current?.abort();
  }, [t]);
  async function discover() {
    refresh.current?.abort();
    const c = new AbortController();
    refresh.current = c;
    busy(true);
    try {
      const result = await destination(
        r.base.line.at(-1)!,
        async (type, args) => {
          const res = await fetch("/api/travel", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, ...args }),
            signal: AbortSignal.any([c.signal, AbortSignal.timeout(12000)]),
          });
          if (!res.ok) throw Error();
          return res.json();
        },
        c.signal,
      );
      if (c.signal.aborted) return;
      const guide = dedupe([...rows, ...result.guide]);
      write({
        ...t,
        r: {
          ...r,
          guide,
          coverage:
            result.coverage +
            " · " +
            (guide.length - rows.length) +
            " new places. Saved listings retained.",
        },
      });
    } catch {
      if (!c.signal.aborted) set("Search unavailable. Saved places retained.");
    } finally {
      if (!c.signal.aborted) busy(false);
    }
  }
  const food = (
    dishes as Record<string, { items: string[]; source: string; at: string }>
  )[q.to.trim().toLowerCase()];
  const update = (patch: Partial<Input>) =>
    write({ ...t, q: { ...q, ...patch } });
  const moves = city?.moves.filter((m) => m.day === day) || [],
    selected =
      city?.moves
        .filter(
          (m) => sight(m.to) && !/Breakfast|Lunch|Dinner|Snack/.test(m.label),
        )
        .map((a) => a.to.name) || [];
  const picks = q.localPicks || [];
  const ordered = [...new Set([...picks, ...selected])];
  function shift(name: string, delta: number) {
    let list = [...ordered],
      i = list.indexOf(name);
    if (i + delta < 0 || i + delta >= list.length) return;
    list.splice(i, 1);
    list.splice(i + delta, 0, name);
    update({ localPicks: list });
  }
  const action = (a: Site) =>
    a.kind === "Stay" ? (
      <button onClick={() => update({ hotel: a.name })}>
        {city?.lodging.name === a.name ? "Current stay" : "Use as my stay"}
      </button>
    ) : a.kind === "Terminal" ? (
      <button onClick={() => update({ terminal: a.name })}>
        Use this terminal
      </button>
    ) : (
      <div className="chips">
        {selected.includes(a.name) || picks.includes(a.name) ? (
          <>
            <button
              onClick={() =>
                update({
                  omit: [...(q.omit || []), a.name],
                  localPicks: picks.filter((n) => n !== a.name),
                })
              }
            >
              Remove visit
            </button>
            <button onClick={() => shift(a.name, -1)}>Earlier</button>
            <button onClick={() => shift(a.name, 1)}>Later</button>
            <button
              onClick={() =>
                update({
                  localPicks: picks.includes(a.name)
                    ? picks.filter((n) => n !== a.name)
                    : [...picks, a.name],
                })
              }
            >
              {picks.includes(a.name) ? "Unlock" : "Prioritise"}
            </button>
          </>
        ) : (
          <button
            onClick={() =>
              update({
                localPicks: [...picks, a.name],
                omit: q.omit?.filter((n) => n !== a.name),
              })
            }
          >
            Add to holiday
          </button>
        )}
      </div>
    );
  const comparisons = new Map<string, NonNullable<typeof city>>();
  function compareStay(name: string) {
    if (!comparisons.has(name))
      comparisons.set(
        name,
        plan({ ...q, hotel: name }, r, t.out, t.stops).city!,
      );
    return comparisons.get(name)!;
  }
  function stayCost(name: string) {
    const v = compareStay(name);
    return v.nightly * p.nights + v.cost;
  }
  function quoteEditor(a: Site) {
    if (!city) return null;
    const quote = roomQuote(q, a.name);
    const other = compareStay(a.name);
    const alternatives = (q.roomQuotes || []).filter(
      (s) => s.split("|").slice(2).join("|") !== a.name,
    );
    return (
      <div className="impact">
        <small>
          {quote
            ? quote.rooms + " room(s) · " + money(quote.rate) + " per room"
            : "Using group allowance"}{" "}
          · {p.nights} nights
        </small>
        <p>
          Rooms + local travel · {money(other.nightly * p.nights + other.cost)}
          <br />
          {money(other.nightly)} per night · {money(other.cost)} transport
          <br />
          {km(a.xy, city.terminal.xy).toFixed(1)} km from arrival
          {q.back
            ? " · " +
              km(a.xy, city.departure.xy).toFixed(1) +
              " km to departure"
            : ""}{" "}
          (direct)
        </p>
        <details>
          <summary>Enter a room quote</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              update({
                roomQuotes: [
                  ...alternatives,
                  data.get("rate") + "|" + data.get("capacity") + "|" + a.name,
                ],
              });
            }}
          >
            <label>
              ₹ per room per night
              <input
                required
                name="rate"
                type="number"
                min={0}
                max={10000000}
                defaultValue={quote?.rate}
              />
            </label>
            <label>
              Guests per room
              <input
                required
                name="capacity"
                type="number"
                min={1}
                max={100}
                defaultValue={quote?.capacity}
              />
            </label>
            <button>Save quote</button>
            {quote && (
              <button
                type="button"
                onClick={() => update({ roomQuotes: alternatives })}
              >
                Clear quote
              </button>
            )}
          </form>
        </details>
      </div>
    );
  }
  const list = rows
    .filter((a) => (kind === "Visits" ? sight(a) : a.kind === kind))
    .sort(
      (a, b) =>
        Number(!!gallery[b.name]) - Number(!!gallery[a.name]) ||
        Number(q.interests?.includes(b.kind) || false) -
          Number(q.interests?.includes(a.kind) || false) ||
        km(a.xy, r.base.line.at(-1)!) - km(b.xy, r.base.line.at(-1)!),
    );
  if (city && kind === "Stay" && sortStay)
    list.sort((a, b) => stayCost(a.name) - stayCost(b.name));
  async function measure() {
    const uncached = moves.filter(
      (m) =>
        ["Taxi", "Car", "Rental", "Walk", "Bicycle", "Motorcycle"].includes(
          m.mode,
        ) &&
        m.distance &&
        !m.line,
    );
    if (!uncached.length) {
      set(
        "No new routable legs. Choose Taxi, Car, Rental, Walk, Motorcycle or Bicycle. Other modes use estimates.",
      );
      return;
    }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    set("Checking road geometry…");
    let segments = [...(r.segments || [])];
    try {
      const groups: (typeof uncached)[] = [];
      for (const m of uncached) {
        const last = groups.at(-1);
        if (
          !last ||
          last.length === 7 ||
          last.at(-1)!.to.xy.join() !== m.from.xy.join() ||
          last[0].mode !== m.mode
        )
          groups.push([m]);
        else last.push(m);
      }
      for (const group of groups) {
        const profile =
          group[0].mode === "Walk"
            ? "foot-walking"
            : group[0].mode === "Bicycle"
              ? "cycling-regular"
              : "driving-car";
        const pts = [group[0].from.xy, ...group.map((m) => m.to.xy)];
        if (group.some((m, i) => m.from.xy.join() !== pts[i].join()))
          throw Error();
        const res = await fetch("/api/travel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "route",
            pts,
            profile,
            costing: profileFor(group[0].mode),
          }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(18000),
          ]),
        });
        const route = road.parse(await res.json());
        if (
          !res.ok ||
          route.legs.some((l) => l.km <= 0 || l.min <= 0) ||
          route.legs.length !== group.length
        )
          throw Error();
        let idx = 0;
        for (const [j, m] of group.entries()) {
          const first = idx;
          for (let k = first + 1; k < route.line.length; k++) {
            if (km(m.to.xy, route.line[k]) < km(m.to.xy, route.line[idx]))
              idx = k;
            if (km(m.to.xy, route.line[k]) < 0.02) break;
          }
          if (
            first === idx ||
            km(m.from.xy, route.line[first]) > 1 ||
            km(m.to.xy, route.line[idx]) > 1
          )
            throw Error();
          segments.push({
            mode: m.mode,
            key: m.from.xy.join() + ":" + m.to.xy.join(),
            provider: route.source,
            line: route.line.slice(first, idx + 1),
            ...route.legs[j],
          });
        }
      }
      controller.signal.throwIfAborted();
      write({ ...t, r: { ...r, segments } });
      set(
        "Measured driving legs applied. New or changed stops may need another check.",
      );
    } catch {
      if (controller.signal.aborted) {
        if (pending.current === controller) set("Measurement cancelled.");
        return;
      }
      set(
        "Route unavailable · local estimates and Google Maps remain available.",
      );
    }
  }
  return (
    <section className="city">
      <small>
        {q.to.toUpperCase()} · {rows.length} LISTINGS
      </small>
      <h3>{schedule ? "Your local itinerary" : "Explore " + q.to}</h3>
      {schedule && moves.length > 0 && (
        <div className="dayPeek">
          {moves
            .filter((a) => /Morning|Afternoon|Evening/.test(a.label))
            .map((a) => (
              <button key={a.id} onClick={() => focus(a.to)}>
                <small>{a.label}</small>
                {a.to.name}
              </button>
            ))}
        </div>
      )}
      {city && (
        <div className="chips">
          {Array.from(new Set(city.moves.map((m) => m.day))).map((n) => (
            <button
              key={n}
              aria-pressed={day === n}
              onClick={() => {
                pick(n);
                focus(undefined);
              }}
            >
              Day {n}
            </button>
          ))}
        </div>
      )}
      {site && (
        <>
          <button onClick={() => focus(undefined)}>Close place</button>
          <PlaceInfo
            a={site}
            hotel={city?.lodging}
            rows={rows}
            action={action(site)}
          />
        </>
      )}
      {city?.alerts.map((s) => (
        <p role="alert" key={s}>
          {s}
        </p>
      ))}
      {!schedule ? (
        <>
          <p role="status">
            {searching
              ? "Searching for attractions, food and stays…"
              : r.coverage || "Refresh this trip for destination research."}
          </p>
          <div className="chips">
            <button disabled={searching} onClick={discover}>
              Find more places
            </button>
            {searching && (
              <button
                onClick={() => {
                  refresh.current?.abort();
                  busy(false);
                }}
              >
                Cancel search
              </button>
            )}
          </div>
          <small>
            {rows.filter(sight).length} sights ·{" "}
            {rows.filter((a) => a.kind === "Food").length} eateries ·{" "}
            {rows.filter((a) => a.kind === "Stay").length} stays. New places can
            change suggested stops.
          </small>
          <Research t={t} sites={list} />
          {kind === "Visits" && (
            <p>
              {list
                .slice(0, 3)
                .map((a) => a.name)
                .join(" · ")}
              {list.length > 0
                ? " — highlights with guide listings. Check hours before you go."
                : ""}
            </p>
          )}
          {food && (
            <div className="impact">
              <small>LOCAL SPECIALITIES</small>
              <p>{food.items.join(" · ")}</p>
              <a href={food.source} target="_blank" rel="noreferrer">
                Tourism guide ↗
              </a>
            </div>
          )}
          <div className="chips">
            {[
              "Visits",
              "Stay",
              "Food",
              "Market",
              "Terminal",
              "Fuel",
              "Parking",
            ].map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => {
                  filter(k);
                  more(10);
                }}
              >
                {k}
              </button>
            ))}
          </div>
          {kind === "Stay" && (
            <p>
              Compare at your group allowance of {money(q.room)} per night.
              Confirm capacity, check-in and live rates.
              {city && (
                <button
                  aria-pressed={sortStay}
                  onClick={() => byCost(!sortStay)}
                >
                  {sortStay
                    ? "Restore suggested order"
                    : "Lowest rooms + transport first"}
                </button>
              )}
            </p>
          )}
          {kind === "Food" && (
            <p>
              Daily meals · {money(q.food)} each,{" "}
              {money(q.food * (q.people + q.children))} total. {q.diet}
            </p>
          )}
          {list.slice(0, count).map((a) => (
            <PlaceInfo
              key={a.name}
              a={a}
              rows={rows}
              hotel={city?.lodging}
              action={
                <>
                  {a.kind === "Stay" && quoteEditor(a)}
                  {action(a)}
                </>
              }
            />
          ))}
          {list.length > count && (
            <button onClick={() => more(count + 10)}>Show more</button>
          )}
          {!list.length && (
            <p>
              Partial coverage.{" "}
              <a
                href={mapLink(kind + " in " + q.to)}
                target="_blank"
                rel="noreferrer"
              >
                Search nearby ↗
              </a>
            </p>
          )}
        </>
      ) : (
        <>
          <div className="impact">
            <small>
              01 ·{" "}
              {q.estimatedRoad
                ? "ROAD UNAVAILABLE · YOUR ESTIMATE"
                : "OUTBOUND"}
            </small>
            <br />
            {q.boarding || q.from} → {city?.terminal.name || q.to} ·{" "}
            {q.carrier || q.mode}
            <br />
            {time(p.events[0].at)} → {time(p.arrival)}
            <br />
            {transit(q) &&
              (q.estimatedRoad
                ? "Your vehicle allowance · " + money(fare(q))
                : "Your timetable · " + money(fare(q)) + " total fares")}
            <button className="primary wide" onClick={start}>
              Continue to navigation
            </button>
          </div>
          {city && (
            <>
              <details>
                <summary>Terminal, hotel & departure buffer</summary>
                {!q.back && (
                  <label>
                    Days at destination
                    <input
                      type="number"
                      min={1}
                      max={366}
                      defaultValue={q.holidayDays ?? 1}
                      onChange={(e) => {
                        const days = e.target.valueAsNumber;
                        if (
                          Number.isInteger(days) &&
                          days >= 1 &&
                          days <= 366
                        ) {
                          pick(Math.min(day, days));
                          update({ holidayDays: days });
                        }
                      }}
                    />
                  </label>
                )}
                {(["terminal", "hotel"] as const).map((k) => (
                  <label key={k}>
                    {k === "hotel" ? "Stay" : "Arrival and departure terminal"}
                    <select
                      value={q[k] || ""}
                      onChange={(e) => update({ [k]: e.target.value })}
                    >
                      <option value="">
                        {k === "hotel"
                          ? "Central suggestion"
                          : "City centre · approximate"}
                      </option>
                      {rows
                        .filter(
                          (a) =>
                            a.kind === (k === "hotel" ? "Stay" : "Terminal"),
                        )
                        .map((a) => (
                          <option key={a.name}>{a.name}</option>
                        ))}
                    </select>
                  </label>
                ))}
                {q.back && (
                  <label>
                    Separate departure terminal
                    <select
                      value={q.departureTerminal || ""}
                      onChange={(e) =>
                        update({ departureTerminal: e.target.value })
                      }
                    >
                      <option value="">Same as arrival</option>
                      {rows
                        .filter((a) => a.kind === "Terminal")
                        .map((a) => (
                          <option key={a.name}>{a.name}</option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Check-in from
                  <input
                    type="time"
                    value={q.checkin || "12:00"}
                    onChange={(e) => update({ checkin: e.target.value })}
                  />
                </label>
                <label>
                  Checkout by
                  <input
                    type="time"
                    value={q.checkout || "11:00"}
                    onChange={(e) => update({ checkout: e.target.value })}
                  />
                </label>
                <label>
                  Minutes before departure
                  <input
                    type="number"
                    min={0}
                    max={360}
                    value={q.bufferMinutes ?? 60}
                    onChange={(e) =>
                      update({
                        bufferMinutes: Math.max(
                          0,
                          Math.min(360, +e.target.value),
                        ),
                      })
                    }
                  />
                </label>
                <p>
                  Allow for luggage storage before check-in. Verify hotel times
                  and terminal with your carrier.
                </p>
              </details>
              <details>
                <summary>Add custom stop</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    const name = String(data.get("name")).trim(),
                      kind = String(data.get("kind")),
                      xy = [Number(data.get("lon")), Number(data.get("lat"))];
                    if (
                      !name ||
                      rows.some((a) => a.name === name) ||
                      km(xy, r.base.line.at(-1)!) > 80
                    ) {
                      set(
                        "Choose a unique name within 80 km of the destination.",
                      );
                      return;
                    }
                    const a = { name, kind, xy };
                    write({
                      ...t,
                      r: { ...r, guide: [a, ...rows] },
                      q: {
                        ...q,
                        ...(kind === "Stay"
                          ? { hotel: name }
                          : kind === "Terminal"
                            ? { terminal: name }
                            : { localPicks: [name, ...picks] }),
                      },
                    });
                    e.currentTarget.reset();
                    set("Saved " + name);
                  }}
                >
                  <input
                    name="name"
                    maxLength={80}
                    placeholder="Place name"
                    required
                  />
                  <select aria-label="Stop type" name="kind">
                    {["Sight", "Food", "Fuel", "Stay", "Terminal"].map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  <input
                    required
                    name="lat"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    placeholder="Latitude"
                  />
                  <input
                    required
                    name="lon"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    placeholder="Longitude"
                  />
                  <button>Add stop</button>
                </form>
              </details>
              <small>
                02 · {q.to.toUpperCase()} · DAY {day}
              </small>
              <label>
                Local travel
                <select
                  value={q.localMode || "Auto"}
                  onChange={(e) =>
                    update({ localMode: e.target.value, legModes: [] })
                  }
                >
                  {Object.keys(modesLocal).map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <p>
                {money(
                  moves.reduce((s, m) => s + m.cost, 0) +
                    q.food * (q.people + q.children) +
                    (day <= p.nights ? city.nightly : 0),
                )}{" "}
                today for meals, local travel and stay ·{" "}
                {money(moves.reduce((s, m) => s + m.cost, 0))} transport today ·{" "}
                {money(city.cost)} local travel all days. Times and rates are
                estimates unless sourced. Confirm check-in and luggage storage.
              </p>
              {status.startsWith("Checking") ? (
                <button onClick={() => pending.current?.abort()}>
                  Cancel measurement
                </button>
              ) : (
                <button onClick={measure}>Measure local routes</button>
              )}
              <details>
                <summary>How local costs work</summary>
                <p>
                  Without a route, distance uses 1.32 × direct distance. Auto
                  assumes ₹25 plus ₹17/km for up to three people. Taxi assumes
                  ₹60 plus ₹22/km for up to four. Metro and bus estimates are
                  per person. These are planning allowances, not quotes.
                </p>
                <p>
                  Meals split the daily allowance across breakfast (20%), lunch
                  (35%), snacks (10%) and dinner (35%). A return home before
                  05:00 adds no extra meal day.
                </p>
              </details>
              <p role="status">{status}</p>
              {food && (
                <p>
                  Try {food.items[(day - 1) % food.items.length]} ·{" "}
                  <a href={food.source} target="_blank" rel="noreferrer">
                    Local dishes ↗
                  </a>
                </p>
              )}
              {moves.map((m, i) => (
                <article className="cityCard" key={m.id}>
                  <small>
                    {i + 1} · {m.label} · {time(m.at + m.minutes * 60000)}
                  </small>
                  <h3>{m.to.name}</h3>
                  {gallery[m.to.name] && (
                    <>
                      <img
                        className="cityPhoto"
                        alt={m.to.name}
                        src={"/" + gallery[m.to.name].path}
                      />
                      <Credit name={m.to.name} />
                    </>
                  )}
                  <p>
                    {m.distance?.toFixed(1)} km · {m.provider || "Estimate"} ·{" "}
                    {m.minutes} min by {m.mode} · {money(m.cost)}{" "}
                    {m.visit > 0 && " · " + m.visit + " min visit"}
                    {m.to.kind === "Food" &&
                      " · " +
                        money(
                          q.food *
                            (
                              {
                                Breakfast: 0.2,
                                Lunch: 0.35,
                                Snack: 0.1,
                                Dinner: 0.35,
                              } as Record<string, number>
                            )[m.label] || 0,
                        ) +
                        " meal allowance each"}
                  </p>
                  <details>
                    <summary>Adjust this stop</summary>
                    <label>
                      Travel to this place
                      <select
                        value={m.mode}
                        onChange={(e) =>
                          update({
                            legModes: [
                              ...(q.legModes || []).filter(
                                (s) =>
                                  !s.endsWith(
                                    "|" +
                                      m.day +
                                      "|" +
                                      city.moves.indexOf(m) +
                                      "|" +
                                      m.to.name,
                                  ),
                              ),
                              e.target.value +
                                "|" +
                                m.day +
                                "|" +
                                city.moves.indexOf(m) +
                                "|" +
                                m.to.name,
                            ],
                          })
                        }
                      >
                        {Object.keys(modesLocal).map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </select>
                    </label>
                    {sight(m.to) && (
                      <>
                        <label>
                          Visit minutes
                          <input
                            type="number"
                            min={5}
                            max={360}
                            defaultValue={m.visit}
                            onBlur={(e) => {
                              if (
                                e.target.valueAsNumber >= 5 &&
                                e.target.valueAsNumber <= 360
                              )
                                write({
                                  ...t,
                                  r: {
                                    ...r,
                                    guide: rows.map((a) =>
                                      a.name === m.to.name
                                        ? {
                                            ...a,
                                            minutes: e.target.valueAsNumber,
                                          }
                                        : a,
                                    ),
                                  },
                                });
                            }}
                          />
                        </label>
                        {action(m.to)}
                      </>
                    )}
                  </details>
                  <Links m={m} />
                </article>
              ))}
            </>
          )}
          {q.back && (
            <p>
              <small>03 · RETURN FROM {city?.departure.name}</small>
              <br />
              {q.bufferMinutes ?? 60} min buffer · Depart{" "}
              {q.returnTime || q.time} on {q.back} · Home {time(p.now)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
