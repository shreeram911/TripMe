import { useEffect, useState, useRef } from "react";
import { cities } from "./data";
import { type Site, km, dedupe, listing, destination, sight } from "./holiday";
import { type Trip, load, persist, money, hours, time, mapLink } from "./model";
import { plan } from "./engine";
import { call, order, circuit, samplingSites } from "./circuit";
import { PlaceInfo } from "./City";
import LocalMap from "./LocalMap";
import { gallery } from "./Guide";
import "./workspace.css";
import "./travel.css";
export default function Regions({
  write,
  open,
}: {
  write: (t: Trip) => void;
  open: (to: string, days: number) => void;
}) {
  const prompt = load("regionPrompt", "");
  const [rows, set] = useState<Site[]>([]),
    [query, type] = useState(prompt),
    [district, scope] = useState("All"),
    [kind, filter] = useState("All"),
    [page, more] = useState(12),
    [selected, select] = useState<Site[]>([]),
    [saved, save] = useState(load<string[]>("regionalSaved", [])),
    [from, base] = useState("Bagalkot"),
    [days, duration] = useState(3),
    [start, depart] = useState("08:00"),
    [date, when] = useState(
      new Date(Date.now() + 19800000).toISOString().slice(0, 10),
    ),
    [hoursLeft, available] = useState(3),
    [budget, cap] = useState(10000),
    [radius, range] = useState(50),
    [mode, choose] = useState("Regional explorer"),
    [message, say] = useState("Loading the directory…"),
    [result, preview] = useState<Trip>(),
    [compare, keep] = useState<Trip[]>([]),
    [busy, wait] = useState<AbortController>(),
    [gps, fix] = useState<number[]>(),
    [custom, extra] = useState<Site[]>([]),
    [placeName, title] = useState(""),
    [focus, look] = useState<Site>();
  const [vehicle, drive] = useState("Car"),
    [people, party] = useState(1),
    [allowance, extras] = useState(0);
  const request = useRef<AbortController | undefined>(undefined);
  const quick = mode === "Quick getaway";
  const origin: Site = {
    name: gps ? "Current position" : from,
    xy: gps || cities[from],
    kind: "Start",
  };
  const districts = Array.from(new Set(rows.map((a) => a.area!))).sort();
  useEffect(() => {
    Promise.all(
      ["regions", "directory"].map((a) =>
        fetch("/" + a + ".json").then((r) => r.json()),
      ),
    )
      .then(([regions, sites]) => {
        const all = dedupe([
          ...regions,
          ...sites
            .filter((a: Site) =>
              ["Badami", "Aihole", "Pattadakal"].includes(a.area || ""),
            )
            .map((a: Site) => ({ ...a, area: "Bagalkote" })),
        ]);
        set(all);
        say("");
        if (prompt) ask(prompt, all);
      })
      .catch(() => say("Directory unavailable. Reconnect to update."));
  }, []);
  useEffect(() => {
    preview(undefined);
    busy?.abort();
  }, [
    selected,
    from,
    days,
    budget,
    start,
    date,
    mode,
    hoursLeft,
    gps,
    radius,
    people,
    vehicle,
    allowance,
  ]);
  useEffect(() => () => request.current?.abort(), []);
  async function explore(place: string, xy?: number[]) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    say("Researching " + place + "…");
    try {
      const pt =
        xy ||
        cities[place] ||
        (await call("locate", { name: place }, controller.signal));
      const v = await destination(
        pt,
        (type, data) => call(type, data, controller.signal),
        controller.signal,
      );
      controller.signal.throwIfAborted();
      title(xy ? "" : place);
      extra(v.guide);
      scope("Nearby");
      say(v.coverage);
      look(undefined);
    } catch {
      if (controller.signal.aborted) return;
      say("Could not locate this area. Try a city or district name.");
    }
  }
  async function districtSearch() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const centers = samplingSites(pool);
    const results = [...pool];
    const reports = new Set<string>();
    for (const center of centers) {
      say("Searching around " + center.name + " · " + district);
      try {
        const data = await destination(
          center.xy,
          (type, args) => call(type, args, controller.signal),
          controller.signal,
        );
        results.push(...data.guide);
        reports.add(data.coverage);
      } catch {
        if (controller.signal.aborted) return;
        reports.add("Search interrupted");
      }
    }
    if (controller.signal.aborted) return;
    const merged = dedupe(results);
    extra(merged);
    scope("Nearby");
    title("");
    look(undefined);
    more(12);
    say(
      district +
        " · " +
        (merged.length - pool.length) +
        " additional listings around " +
        centers.map((c) => c.name).join(", ") +
        ". Nearby results may cross district boundaries. " +
        [...reports].join(" · "),
    );
  }
  function ask(s: string, data = rows) {
    request.current?.abort();
    say("");
    select([]);
    fix(undefined);
    s = s.replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|fifteen)\b/gi,
      (w) =>
        String(
          "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen"
            .split(" ")
            .indexOf(w.toLowerCase()),
        ),
    );
    if (/motorcycle|motorbike|scooter/i.test(s)) {
      drive("Motorcycle");
      party(1);
    } else if (/family/i.test(s)) {
      drive("Car");
      party(4);
    } else if (/car/i.test(s)) drive("Car");
    const d = data.find(
      (a) =>
        a.area &&
        s
          .toLowerCase()
          .includes(a.area.toLowerCase().replace("bagalkote", "bagalkot")),
    );
    const city = Object.keys(cities).find((n) =>
      s.toLowerCase().includes(n.toLowerCase()),
    );
    const near =
      /near me|afternoon|hours?|free this|within|evening|tomorrow|free day/i.test(
        s,
      ) && !/hotel|stay|food/i.test(s);
    const length = +(
      s.match(/(\d+) days?/i)?.[1] ||
      (/1 day/i.test(s) ? 1 : /weekend/i.test(s) ? 2 : 3)
    );
    duration(Math.min(30, length));
    choose(near ? "Quick getaway" : "Regional explorer");
    if (near && city) base(city);
    if (near) {
      available(
        Math.min(
          30,
          +(
            s.match(/(\d+) hours?/i)?.[1] ||
            (/free day|tomorrow/i.test(s) ? 10 : 3)
          ),
        ),
      );
      depart(
        /afternoon/i.test(s) ? "14:00" : /evening/i.test(s) ? "17:00" : "08:00",
      );
      range(+(s.match(/(\d+) km/i)?.[1] || 50));
    }
    if (/tomorrow/i.test(s))
      when(
        new Date(Date.now() + 86400000 + 19800000).toISOString().slice(0, 10),
      );
    const amount = s.replaceAll(",", "").match(/(?:₹|rs\.?|inr)\s*(\d+)/i);
    if (amount) cap(+amount[1]);
    filter(
      /waterfall/i.test(s)
        ? "Waterfall"
        : /temple/i.test(s)
          ? "Temple"
          : /histor|heritage/i.test(s)
            ? "Heritage"
            : /food/i.test(s)
              ? "Food"
              : /hotel/i.test(s)
                ? "Stay"
                : /wildlife/i.test(s)
                  ? "Wildlife"
                  : /museum/i.test(s)
                    ? "Museum"
                    : /coast/i.test(s)
                      ? "Coast"
                      : "All",
    );
    extra([]);
    scope(d?.area || "All");
    look(undefined);
    more(12);
    if (city && !d && near) {
      void explore(city);
    } else if (city && !d && !near) {
      base(city);
      void explore(city);
    } else if (
      !d &&
      !city &&
      !near &&
      !/karnataka|temple|histor|weekend|waterfall|motorcycle|hotel|food|family/i.test(
        s,
      ) &&
      s.trim()
    )
      void explore(s.replace(/^(explore|show me|visit)\s+/i, "").trim());
  }
  const pool =
    district === "Nearby"
      ? custom
      : dedupe([...custom, ...rows]).filter(
          (a) => district === "All" || a.area === district,
        );
  const list = pool
    .filter(
      (a) =>
        kind === "All" ||
        (kind === "Saved" && saved.includes(a.name)) ||
        a.kind === kind,
    )
    .filter(
      (a) =>
        !quick ||
        (km(origin.xy, a.xy) <= radius &&
          ((km(origin.xy, a.xy) * 2 * 1.32) / 45) * 60 + 60 <= hoursLeft * 60 &&
          (((km(origin.xy, a.xy) * 2 * 1.32) / (vehicle === "Car" ? 15 : 40)) *
            100 +
            allowance) *
            1.1 <=
            budget),
    )
    .sort((a, b) =>
      quick
        ? km(origin.xy, a.xy) - km(origin.xy, b.xy)
        : Number(!!gallery[b.name]) - Number(!!gallery[a.name]),
    );
  const toggle = (a: Site) =>
    select(
      selected.some((b) => a.name === b.name)
        ? selected.filter((b) => a.name !== b.name)
        : [...selected, a].slice(0, 6),
    );
  async function build() {
    if (quick && selected.some((a) => km(origin.xy, a.xy) > radius)) {
      say("A selected stop is outside the radius. Change the selection.");
      return;
    }
    const c = new AbortController();
    wait(c);
    preview(undefined);
    say("Measuring outbound and return roads…");
    try {
      const v = await circuit(
        origin,
        selected,
        date,
        start,
        budget,
        quick ? hoursLeft * 60 : days * 1440,
        quick,
        c.signal,
        { people, mode: vehicle, allowance },
      );
      c.signal.throwIfAborted();
      preview(v);
      say("");
    } catch (e) {
      say(
        c.signal.aborted
          ? "Cancelled"
          : (e as Error).message +
              " Directory and external directions remain available.",
      );
    } finally {
      wait(undefined);
    }
  }
  const p = result && plan(result.q, result.r, result.out, result.stops);
  return (
    <div className="atlas">
      <small>TRIPME / EXPLORE</small>
      <h2>Where could you go?</h2>
      <form
        className="askBox"
        onSubmit={(e) => {
          e.preventDefault();
          ask(query);
        }}
      >
        <input
          aria-label="Ask about a region"
          value={query}
          placeholder="Explore Bagalkot district, Pune or coastal Karnataka"
          onChange={(e) => type(e.target.value)}
        />
        <button className="primary">Discover</button>
      </form>
      <div className="chips">
        {["Regional explorer", "Quick getaway", "Multi-destination"].map(
          (m) => (
            <button
              key={m}
              aria-pressed={m === mode}
              onClick={() => {
                choose(m);
                select([]);
                say("");
              }}
            >
              {m}
            </button>
          ),
        )}
      </div>
      <div className="atlasGrid">
        <div>
          <div className="grid">
            <label>
              District
              <select
                aria-label="District"
                value={district}
                onChange={(e) => {
                  request.current?.abort();
                  say("");
                  scope(e.target.value);
                  extra([]);
                  more(12);
                  look(undefined);
                }}
              >
                <option>All</option>
                {districts.map((a) => (
                  <option key={a}>{a}</option>
                ))}
                {district === "Nearby" && <option>Nearby</option>}
              </select>
            </label>
            <label>
              Category
              <select
                aria-label="Category"
                value={kind}
                onChange={(e) => {
                  filter(e.target.value);
                  more(12);
                  look(undefined);
                }}
              >
                {[
                  "All",
                  "Saved",
                  "Heritage",
                  "Nature",
                  "Waterfall",
                  "Coast",
                  "Wildlife",
                  "Temple",
                  "Town",
                  "Food",
                  "Stay",
                  "Market",
                  "Sight",
                  "Activity",
                  "Museum",

                  "Terminal",
                  "Parking",
                  "Fuel",
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <p>
            {list.length} {quick ? "estimated candidates" : "places"} ·{" "}
            {districts.length} Karnataka districts · Partial coverage
          </p>
          {district !== "All" && district !== "Nearby" && (
            <button onClick={districtSearch}>Research nearby places</button>
          )}
          {district === "Nearby" && placeName && (
            <button onClick={() => open(placeName, days)}>
              Plan a holiday in {placeName}
            </button>
          )}
          <a
            href="https://igod.gov.in/sg/KA/E042/organizations"
            target="_blank"
            rel="noreferrer"
          >
            District index ↗
          </a>
          {dedupe([...(focus ? [focus] : []), ...list.slice(0, page)]).map(
            (a) => (
              <PlaceInfo
                key={a.name}
                a={a}
                rows={list}
                action={
                  <div className="chips">
                    <button onClick={() => toggle(a)}>
                      {selected.some((b) => a.name === b.name)
                        ? "Remove"
                        : "Add stop"}
                    </button>
                    <button
                      onClick={() => {
                        const v = saved.includes(a.name)
                          ? saved.filter((b) => b !== a.name)
                          : [...saved, a.name];
                        save(v);
                        persist("regionalSaved", v);
                      }}
                    >
                      {saved.includes(a.name) ? "Saved" : "Save place"}
                    </button>
                  </div>
                }
              />
            ),
          )}
          {list.length > page && (
            <button onClick={() => more(page + 12)}>More places</button>
          )}
        </div>
        <aside className="circuit">
          <div className="regionMap">
            <LocalMap
              sites={list}
              choose={(a) => {
                look(a);
                document
                  .querySelector(".atlasGrid>div")
                  ?.scrollIntoView({ block: "start" });
              }}
            />
          </div>
          <div className="regionForm">
            <label>
              From
              <select
                value={from}
                onChange={(e) => {
                  base(e.target.value);
                  fix(undefined);
                }}
              >
                {Object.keys(cities).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => when(e.target.value)}
              />
            </label>
            <label>
              Start
              <input
                type="time"
                value={start}
                onChange={(e) => depart(e.target.value)}
              />
            </label>
            <label>
              {quick ? "Hours available" : "Days available"}
              <input
                min={1}
                max={30}
                type="number"
                value={quick ? hoursLeft : days}
                onChange={(e) =>
                  (quick ? available : duration)(+e.target.value)
                }
              />
            </label>
            <label>
              Budget ₹
              <input
                type="number"
                value={budget}
                onChange={(e) => cap(+e.target.value)}
              />
            </label>
            <label>
              Vehicle
              <select
                value={vehicle}
                onChange={(e) => {
                  drive(e.target.value);
                  if (e.target.value === "Motorcycle")
                    party(Math.min(2, people));
                }}
              >
                <option>Car</option>
                <option>Motorcycle</option>
              </select>
            </label>
            <label>
              Travellers
              <input
                type="number"
                min={1}
                max={vehicle === "Car" ? 5 : 2}
                value={people}
                onChange={(e) => party(+e.target.value)}
              />
            </label>
            <label>
              Extra costs ₹
              <input
                type="number"
                min={0}
                value={allowance}
                onChange={(e) => extras(+e.target.value)}
              />
            </label>
            {quick && (
              <label>
                Radius km
                <input
                  type="number"
                  value={radius}
                  onChange={(e) => range(+e.target.value)}
                />
              </label>
            )}
          </div>
          {quick && (
            <button
              onClick={() =>
                navigator.geolocation.getCurrentPosition(
                  (v) => fix([v.coords.longitude, v.coords.latitude]),
                  () => say("Location unavailable. Select a city."),
                )
              }
            >
              {gps ? "Using GPS" : "Use my location"}
            </button>
          )}
          <small>
            {people} traveller(s) ·{" "}
            {vehicle === "Car"
              ? "Car · 15"
              : "Motorcycle · confirm access · 40"}{" "}
            km/L · ₹100/L · 60 min per stop ·{" "}
            {quick
              ? "fuel, extras and reserve"
              : "₹400 meals/person/day · ₹1,800 per two guests/night"}{" "}
            · include entry and tolls in extra costs
          </small>
          <div className="chips">
            <button
              onClick={() =>
                select(
                  order(
                    origin.xy,
                    list.filter(
                      (a) =>
                        km(a.xy, origin.xy) > 0.05 &&
                        (sight(a) || kind === "Food" || kind === "Stay"),
                    ),
                  ).slice(0, Math.min(6, quick ? 1 : Math.max(1, days * 2))),
                )
              }
            >
              Suggest circuit
            </button>
            {selected.length > 0 && (
              <button onClick={() => select([])}>Clear</button>
            )}
          </div>
          <b>
            {order(origin.xy, selected)
              .map((a) => a.name)
              .join(" → ") || "Choose up to six stops"}
          </b>
          {busy ? (
            <button onClick={() => busy.abort()}>Cancel</button>
          ) : (
            <button
              className="primary"
              disabled={!selected.length || !date || !start}
              onClick={build}
            >
              Check round trip
            </button>
          )}
          {message && <p role="status">{message}</p>}
          {compare.length > 0 && (
            <details open>
              <summary>Compared circuits</summary>
              {compare.map((c) => {
                const v = plan(c.q, c.r, c.out, c.stops);
                return (
                  <div key={c.id}>
                    <p>
                      {[
                        c.q.from,
                        ...c.stops.map((a) => a.name),
                        c.q.to,
                        c.q.from,
                      ].join(" → ")}
                    </p>
                    <b>
                      {hours(v.elapsed)} · {money(v.total)} · {v.km.toFixed(1)}{" "}
                      km
                    </b>
                    <button
                      onClick={() => {
                        write(c);
                        location.hash = c.id;
                      }}
                    >
                      Save circuit
                    </button>
                  </div>
                );
              })}
            </details>
          )}
          {result && p && (
            <>
              <strong>
                {p.km.toFixed(1)} km · {hours(p.elapsed)} · {money(p.total)}
              </strong>
              <p>Back {time(p.now)}</p>
              <details>
                <summary>{p.days} day(s) · see schedule & costs</summary>
                {p.events.map((e, i) => (
                  <p key={i}>
                    {time(e.at)} · {e.label}{" "}
                    {e.minutes > 0 ? hours(e.minutes) : ""}
                  </p>
                ))}
                {Object.entries(p.costs)
                  .filter(([, n]) => n > 0)
                  .map(([k, n]) => (
                    <p key={k}>
                      {k} · {money(n)}
                    </p>
                  ))}
              </details>
              <button
                onClick={() =>
                  keep(
                    [
                      result,
                      ...compare.filter((a) => a.id !== result.id),
                    ].slice(0, 3),
                  )
                }
              >
                Keep for comparison
              </button>
              <button
                onClick={() => {
                  write(result);
                  location.hash = result.id;
                }}
              >
                Save trip
              </button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
