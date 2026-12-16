import { useState, useEffect, type ReactNode } from "react";
import {
  CarFront,
  Caravan,
  BusFront,
  Bike,
  TrainFront,
  Plane,
  Zap,
  Car,
  Check,
  ArrowRight,
  ChevronLeft,
  SlidersHorizontal,
  Clock,
  Mountain,
  Camera,
  Sparkles,
  Utensils,
  Landmark,
  Church,
  Waves,
  Trees,
  MapPin,
  Compass,
  Route,
  Smartphone,
  ShieldCheck,
  CalendarDays,
  ArrowUpRight,
  Binoculars,
  Footprints,
  CloudSun,
} from "lucide-react";
import { type Input, initial, plan, road, transit } from "./engine";
import { load, persist, money, hours, mapLink } from "./model";
import { places, key, cities } from "./data";
import photos from "../public/photos.json";
export const icons = [
  Car,
  Bike,
  Bike,
  CarFront,
  Zap,
  BusFront,
  TrainFront,
  Plane,
  Caravan,
];
export const vehicles = [
  "Car",
  "Motorcycle",
  "Scooter",
  "SUV",
  "EV",
  "Bus",
  "Train",
  "Flight",
  "Rental",
];
export const kinds = [
  "Waterfall",
  "Mountains",
  "Beach",
  "Temple",
  "Heritage",
  "Wildlife",
  "Nature",
  "Adventure",
  "Local food",
  "Hidden gems",
];
const categories = [
  "Waterfalls",
  "Mountains",
  "Beaches",
  "Temples",
  "History",
  "Wildlife",
  "Viewpoints",
  "Adventure",
  "Local food",
  "Hidden gems",
];
const catIcons = [
  Waves,
  Mountain,
  Waves,
  Church,
  Landmark,
  Binoculars,
  Camera,
  Footprints,
  Utensils,
  Compass,
];
export const gallery = photos as Record<
  string,
  (typeof photos)["Belgaum Fort"]
>;
export function Credit({ name }: { name: string }) {
  const a = gallery[name];
  return a ? (
    <small className="credit">
      <a href={a.source} target="_blank" rel="noreferrer">
        Photo · {a.author}
      </a>
      <a href={a.terms} target="_blank" rel="noreferrer">
        {a.license}
      </a>{" "}
      · resized
    </small>
  ) : null;
}
export function SavedStops() {
  const [items, set] = useState(load<string[]>("savedStops", []));
  return (
    <>
      {items.length > 0 && <h2>Saved stops</h2>}
      {items.map((n) => (
        <div className="row panel" key={n}>
          <a href={mapLink(n + " India")}>{n} ↗</a>
          <button
            onClick={() => {
              const a = items.filter((b) => b !== n);
              set(a);
              persist("savedStops", a);
            }}
          >
            Remove
          </button>
        </div>
      ))}
    </>
  );
}
import { OpenAI } from "./OpenAI";
export function Connections() {
  const [tick, update] = useState(0);
  const [config, set] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "configuration" }),
    })
      .then((r) => r.json())
      .then(set)
      .catch(() => set({ Connection: "Offline" }));
  }, [tick]);
  return (
    <div className="page">
      <small>TRIPME / SETTINGS</small>
      <h2>Travel data</h2>
      <OpenAI refresh={() => update((v) => v + 1)} />
      <p>
        Configured sources are listed below. Each trip shows which requests
        succeeded. Private keys belong in the server environment.
      </p>
      {Object.entries(config).map(([a, b]) => (
        <div key={a} className="row">
          <b>{a}</b>
          <span>{b}</span>
        </div>
      ))}
      <details>
        <summary>Connect a provider</summary>
        <p>
          Set OSRM_URL or ORS_KEY for road routes. Set OVERPASS_URL for local
          amenities, WEATHER_URL for forecasts, BRAVE_KEY for web search and
          YOUTUBE_KEY for videos. Connect OPENAI_API_KEY or GEMINI_KEY with
          AI_PROVIDER. Restart the server. See API_SETUP.md for the complete
          checklist.
        </p>
      </details>
      <a href="#help">Sources, accuracy & privacy ↗</a>
    </div>
  );
}
export function Story({
  go,
  patch,
  cards,
  routes,
  heading,
}: {
  go: (to: string, from?: string) => void;
  patch: (v: Partial<Input>) => void;
  cards: ReactNode;
  routes: ReactNode;
  heading: string;
}) {
  const [step, choose] = useState(0),
    [mode, select] = useState(0),
    [summary, display] = useState("");
  const stops = ["Belgaum Fort", "Kamal Basadi", "Gokak Falls"];
  useEffect(() => {
    fetch("/roads.json")
      .then((r) => r.json())
      .then((db) => {
        const a = places.find((p) => p.name === stops[step])!,
          q = { ...initial, date: "2027-01-01", from: "Bagalkot", to: "Goa" },
          base = road.parse(db[key([cities.Bagalkot, cities.Goa])]),
          route = road.parse(db[key([cities.Bagalkot, a.xy, cities.Goa])]),
          r = { base, options: [], weather: "", warnings: [] },
          p = plan(q, r, route, [
            { ...a, route, index: 0, d: 0, add: 0, delay: 0 },
          ]),
          d = plan(q, r, base, []);
        display(
          "+" +
            p.extra.toFixed(1) +
            " km  ·  " +
            hours(p.elapsed - d.elapsed) +
            " extra  ·  +" +
            money(p.total - d.total),
        );
      })
      .catch(() => display("Road comparison unavailable"));
  }, [step]);
  return (
    <>
      <section id="demo" className="demo">
        <div>
          <small className="eyebrow">
            <Route /> ROUTE DISCOVERY
          </small>
          <h2>What’s on the way?</h2>
          <p>
            Try a stop between Bagalkot and Goa. Compare the extra time and
            travel cost before you add it.
          </p>
          <div className="chips">
            {stops.map((s, i) => (
              <button
                key={s}
                aria-pressed={step === i}
                onClick={() => choose(i)}
              >
                {s}
              </button>
            ))}
          </div>
          <b>{summary}</b>
          <p className="caption">
            Saved roads · 45 min visit · 15 km/L at ₹100/L · excludes entry fees
          </p>
        </div>
        <div>
          <img
            key={step}
            src={"/" + gallery[stops[step]]?.path}
            alt={stops[step]}
            loading="lazy"
          />
          <Credit name={stops[step]} />
        </div>
      </section>
      <div className="row">
        <h2>{heading}</h2>
        <a href="#explore">
          See all <ArrowUpRight size={17} />
        </a>
      </div>
      {cards}
      <section className="hiddenGems">
        <h2>Hidden gems worth a detour</h2>
        {["Nisargadhama", "Srirangapatna Fort", "Chitradurga Fort"].map(
          (n, i) => (
            <div key={n}>
              <img src={"/" + gallery[n]?.path} alt={n} loading="lazy" />
              <div>
                <small>{["Coorg", "Mysuru", "Hampi"][i]} route</small>
                <h3>{n}</h3>
                <Credit name={n} />
              </div>
              <button
                aria-label={"Plan via " + n}
                onClick={() => {
                  patch({
                    from: "Bengaluru",
                    to: ["Coorg", "Mysuru", "Hampi"][i],
                    must: n,
                  });
                  location.hash = "plan";
                }}
              >
                <ArrowUpRight />
              </button>
            </div>
          ),
        )}
      </section>
      <section className="wheels">
        <div>
          <small>YOUR WAY TO TRAVEL</small>
          <h2>Choose your ride</h2>
          <p>
            {
              [
                "Plan for fuel, breaks and parking.",
                "Keep the stretches between breaks shorter.",
                "Check your range before each stretch.",
                "Use your own arrival times and fares.",
              ][mode]
            }
          </p>
        </div>
        <div className="chips">
          {[0, 1, 4, 6].map((j, i) => {
            const Icon = icons[j];
            return (
              <button
                aria-pressed={mode === i}
                key={j}
                onClick={() => {
                  select(i);
                  patch(defaults(vehicles[j]));
                }}
              >
                <Icon />
                {vehicles[j]}
              </button>
            );
          })}
        </div>
      </section>
      <h2>Weekend escapes</h2>
      {routes}
      <h2>From your door and back</h2>
      <ol className="story">
        {[
          "Pick two places",
          "Choose a vehicle",
          "Find nearby stops",
          "Compare your spend",
          "Check travel time",
          "Save your itinerary",
        ].map((s, i) => (
          <li key={s} style={{ animationDelay: i * 50 + "ms" }}>
            <small>0{i + 1}</small>
            {s}
          </li>
        ))}
      </ol>
      <div className="features">
        <div>
          <Sparkles />
          <h3>Ask as you plan</h3>
          <p>
            Preview a cheaper route or change departure time. Local tools work
            without an AI subscription.
          </p>
          <button onClick={() => go("Goa", "Bagalkot")}>
            Try a journey <ArrowRight />
          </button>
        </div>
        <div>
          <Smartphone />
          <h3>Take it offline</h3>
          <p>
            Keep your itinerary, packing list and expenses with you on the road.
          </p>
          <a href="#help">Install TripMe ↗</a>
        </div>
        <div>
          <ShieldCheck />
          <h3>Know your sources</h3>
          <p>
            See which distances come from road data and which costs are your
            estimates.
          </p>
          <a href="#connections">Check providers ↗</a>
        </div>
      </div>
    </>
  );
}
export const defaults = (mode: string) => ({
  mode,
  rate: mode === "EV" ? 10 : 100,
  mileage:
    mode === "Motorcycle"
      ? 40
      : mode === "Scooter"
        ? 35
        : mode === "SUV"
          ? 12
          : 15,
  tank: ["Motorcycle", "Scooter"].includes(mode) ? 10 : 40,
  rest: ["Motorcycle", "Scooter"].includes(mode) ? 90 : 120,
  model: "",
});
type Props = {
  q: Input;
  patch: (o: Partial<Input>) => void;
  fields: ReactNode;
  input: (
    k: keyof Input,
    title: string,
    min?: number,
    max?: number,
  ) => ReactNode;
  submit: (e: React.FormEvent, custom?: Input) => void;
  err: string;
  busy: string;
  cancel: () => void;
  garage: Input[];
  save: () => void;
  restore: (v: Input) => void;
};
export function Guide({
  q,
  patch,
  fields,
  input,
  submit,
  err,
  busy,
  cancel,
  garage,
  save,
  restore,
}: Props) {
  const [step, set] = useState(0),
    [per, unit] = useState(false);
  const titles = [
    "Where are you going?",
    "How will you travel?",
    "What’s your budget?",
    "What catches your eye?",
    "Ready for the road?",
  ];
  const n = q.people + q.children,
    publicMode = transit(q);
  const interests = q.interests || [q.interest];
  const next = (i: number) => {
    set(i);
    window.scrollTo(0, 0);
  };
  const nights = q.back
    ? Math.round((Date.parse(q.back) - Date.parse(q.date)) / 86400000)
    : 0;
  if (busy)
    return (
      <section className="waiting" aria-live="polite">
        <small>PLANNING YOUR JOURNEY</small>
        <h2>
          {q.from} → {q.to}
        </h2>
        <div className="driving">
          <Car />
          <MapPin />
        </div>
        <h3>{busy}</h3>
        <p>We only recommend detours with a road estimate.</p>
        <button onClick={cancel}>Cancel</button>
      </section>
    );
  return (
    <form
      className="guide"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 4) {
          const button = (e.nativeEvent as SubmitEvent).submitter;
          if (button?.id === "estimatedHoliday") {
            const data = new FormData(e.currentTarget);
            const minutes = Number(data.get("minutes")),
              cost = Number(data.get("vehicleCost"));
            if (!minutes || !data.get("vehicleCost")) return;
            return submit(e, {
              ...q,
              estimatedRoad: true,
              purpose: "Destination holiday",
              transitMinutes: minutes,
              returnMinutes: minutes,
              groupFare: true,
              roundFare: true,
              fare: cost,
              boarding: "",
              carrier: "",
              must: "",
            });
          }
          return submit(e);
        }
        next(step + 1);
      }}
    >
      <div className="steps">
        {["Journey", "Travel", "Budget", "Interests", "Review"].map((s, i) => (
          <button
            type="button"
            key={s}
            disabled={i > step}
            aria-current={step === i ? "step" : undefined}
            onClick={() => next(i)}
          >
            <b>{i < step ? <Check size={15} /> : i + 1}</b>
            {s}
          </button>
        ))}
      </div>
      <div className="wizard" key={step}>
        <small>STEP {step + 1} OF 5</small>
        <h2>{titles[step]}</h2>
        {step === 0 && (
          <>
            <div className="bar">{fields}</div>
            <label>
              Trip type
              <select
                value={q.purpose || "Road trip"}
                onChange={(e) => patch({ purpose: e.target.value })}
              >
                <option>Road trip</option>
                <option>Destination holiday</option>
              </select>
            </label>
            <a href="#regions">
              Regional explorer · Quick getaway · Multi-destination →
            </a>
            <div className="grid">
              {input("date", "Departure date")}
              {input("time", "Start time · IST")}
              {input("back", "Return date · optional")}
              {q.back && (
                <label>
                  Return departure
                  <input
                    type="time"
                    required
                    value={q.returnTime || q.time}
                    onChange={(e) => patch({ returnTime: e.target.value })}
                  />
                </label>
              )}
            </div>
            <p>
              {q.back
                ? Math.max(0, nights) +
                  " nights planned · change the return date to adjust your stay."
                : "One way · leave the return date blank to finish at your destination."}
            </p>
            {q.from &&
              q.to &&
              q.from.trim().toLowerCase() === q.to.trim().toLowerCase() && (
                <p role="alert">Choose two different places.</p>
              )}
            <a href="#connections">Route coverage & providers ↗</a>
          </>
        )}
        {step === 1 && (
          <>
            <div className="pick">
              {vehicles.map((v, i) => {
                const Icon = icons[i];
                return (
                  <button
                    type="button"
                    key={v}
                    onClick={() =>
                      patch({
                        ...defaults(v),
                        estimatedRoad: false,
                        purpose: ["Bus", "Train", "Flight"].includes(v)
                          ? "Destination holiday"
                          : q.purpose,
                      })
                    }
                    aria-pressed={q.mode === v}
                  >
                    <Icon />
                    {v}
                  </button>
                );
              })}
            </div>
            {publicMode ? (
              <>
                <p>
                  Timetable planning uses your confirmed times and fares. Road
                  detours aren’t available for this mode.
                </p>
                <div className="grid">
                  <label>
                    Fare ₹
                    <input
                      required
                      type="number"
                      min="0"
                      value={q.fare ?? ""}
                      onChange={(e) => patch({ fare: +e.target.value })}
                    />
                  </label>
                  <label>
                    Fare covers
                    <select
                      value={q.groupFare ? "Group" : "Per person"}
                      onChange={(e) =>
                        patch({ groupFare: e.target.value === "Group" })
                      }
                    >
                      <option>Per person</option>
                      <option>Group</option>
                    </select>
                  </label>
                  {q.back && (
                    <label>
                      Fare direction
                      <select
                        value={q.roundFare ? "Round trip" : "One way"}
                        onChange={(e) =>
                          patch({ roundFare: e.target.value === "Round trip" })
                        }
                      >
                        <option>One way</option>
                        <option>Round trip</option>
                      </select>
                    </label>
                  )}
                  <label>
                    Boarding terminal
                    <input
                      placeholder={q.from}
                      value={q.boarding || ""}
                      onChange={(e) => patch({ boarding: e.target.value })}
                    />
                  </label>
                  <label>
                    Carrier
                    <input
                      value={q.carrier || ""}
                      onChange={(e) => patch({ carrier: e.target.value })}
                    />
                  </label>
                  <label>
                    Trip minutes incl. transfers
                    <input
                      required
                      type="number"
                      min="1"
                      max="10080"
                      value={q.transitMinutes || ""}
                      onChange={(e) =>
                        patch({ transitMinutes: +e.target.value })
                      }
                    />
                  </label>
                  {q.back && (
                    <label>
                      Return minutes
                      <input
                        required
                        type="number"
                        min="1"
                        max="10080"
                        value={q.returnMinutes || q.transitMinutes || ""}
                        onChange={(e) =>
                          patch({ returnMinutes: +e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="grid">
                  {input("model", "Make & model")}
                  {q.mode === "EV" ? (
                    <>
                      {input("range", "Full range km", 1)}
                      {input("capacity", "Battery kWh", 1)}
                      {input("charge", "Starting %", 16, 100)}
                    </>
                  ) : (
                    input("mileage", "Mileage km/L", 1)
                  )}
                  {input(
                    "rate",
                    q.mode === "EV" ? "₹ per kWh" : "Fuel ₹ / litre",
                  )}
                  {input("speed", "Average km/h", 1, 120)}
                </div>
                <p>
                  Editable estimates · motorcycle and scooter routes require
                  Valhalla.
                </p>
                <div className="chips">
                  <button
                    type="button"
                    disabled={!q.model.trim()}
                    onClick={save}
                  >
                    Save to garage
                  </button>
                  {garage.map((g) => (
                    <button
                      type="button"
                      key={g.model}
                      onClick={() => restore(g)}
                    >
                      {g.model}
                    </button>
                  ))}
                </div>
                <details>
                  <summary>Driving preferences</summary>
                  <div className="grid">
                    {q.mode !== "EV" && input("tank", "Tank litres", 1)}
                    {input("maxDrive", "Daily driving hours", 1, 16)}
                    {input("rest", "Break every (minutes)", 15, 240)}
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={q.night}
                      onChange={(e) => patch({ night: e.target.checked })}
                    />{" "}
                    Avoid night driving · 8 pm to 6 am
                  </label>
                </details>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <div className="chips">
              {["Group total", "Per person"].map((s, i) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={per === !!i}
                  onClick={() => unit(!!i)}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="grid">
              <label>
                Budget ₹ {per ? "each" : "overall"}
                <input
                  required
                  type="number"
                  min={0}
                  max={10000000}
                  value={per ? Math.round(q.budget / Math.max(1, n)) : q.budget}
                  onChange={(e) =>
                    patch({ budget: +e.target.value * (per ? n : 1) })
                  }
                />
              </label>
              {(["people", "children"] as const).map((k) => (
                <label key={k}>
                  {k === "people" ? "Adults" : "Children"}
                  <input
                    type="number"
                    min={k === "people" ? 1 : 0}
                    max={50}
                    value={q[k]}
                    required
                    onChange={(e) =>
                      patch({
                        [k]: +e.target.value,
                        ...(per
                          ? {
                              budget:
                                Math.round(q.budget / Math.max(1, n)) *
                                (n - q[k] + +e.target.value),
                            }
                          : {}),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <h3>
              {money(q.budget)} group · {money(q.budget / Math.max(1, n))} each
            </h3>
            <div className="grid">
              <label>
                Accommodation
                <select
                  value={q.stay || "Hotel"}
                  onChange={(e) =>
                    patch({
                      stay: e.target.value,
                      room:
                        e.target.value === "Friends or family"
                          ? 0
                          : e.target.value === "Hostel"
                            ? 900
                            : 1800,
                    })
                  }
                >
                  {["Hotel", "Hostel", "Friends or family"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Food
                <select
                  value={q.diet || "Any"}
                  onChange={(e) => patch({ diet: e.target.value })}
                >
                  {["Any", "Vegetarian", "Vegan", "Local cuisine"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {input("room", "Rooms ₹ / night for everyone")}
              {input("food", "Meals ₹ / person per day")}
            </div>
            <details>
              <summary>Extra costs & reserve</summary>
              <div className="grid">
                {input("tolls", "Tolls ₹")}
                {input("fees", "Entry fees ₹")}
                {input("other", "Other ₹")}
                {input("buffer", "Reserve %", 0, 100)}
              </div>
            </details>
          </>
        )}
        {step === 3 && (
          <>
            <div className="pick">
              {categories.map((s, i) => {
                const Icon = catIcons[i],
                  kind = kinds[i],
                  chosen = interests.includes(kind);
                return (
                  <button
                    type="button"
                    key={s}
                    aria-pressed={chosen}
                    onClick={() => {
                      const a = chosen
                        ? interests.filter((v) => v !== kind)
                        : [...interests.filter((v) => v !== "All"), kind];
                      patch({ interests: a, interest: a[0] || "All" });
                    }}
                  >
                    <Icon />
                    {s}
                  </button>
                );
              })}
            </div>
            {!publicMode && (
              <>
                <label>
                  Extra exploration time · {hours(q.extra)}
                  <input
                    type="range"
                    min="0"
                    max="480"
                    step="15"
                    value={q.extra}
                    onChange={(e) => patch({ extra: +e.target.value })}
                  />
                </label>
                <details>
                  <summary>
                    <SlidersHorizontal /> Discovery preferences
                  </summary>
                  <div className="grid">
                    {input("corridor", "Corridor km", 1, 50)}
                    {input("detour", "Max added km")}
                    {input("must", "Prioritise a stop")}
                    {input("exclude", "Exclude · comma separated")}
                    {input("notes", "Other travel notes")}
                  </div>
                </details>
              </>
            )}
            {publicMode && (
              <p>
                Your interests guide local sightseeing. Choose a terminal and
                stay in Discover.
              </p>
            )}
          </>
        )}
        {step === 4 && (
          <>
            {!q.back && (publicMode || q.purpose === "Destination holiday") && (
              <label>
                Days at destination including arrival
                <input
                  type="number"
                  min={1}
                  max={366}
                  required
                  defaultValue={q.holidayDays ?? 1}
                  onChange={(e) => {
                    if (e.target.validity.valid)
                      patch({ holidayDays: +e.target.value });
                  }}
                />
              </label>
            )}
            <h3>
              {q.from} → {q.to}
            </h3>
            {[
              ["Departure", q.date + " · " + q.time + " IST"],
              [
                "Return",
                q.back
                  ? q.back +
                    " · " +
                    (q.returnTime || q.time) +
                    " · " +
                    nights +
                    " nights"
                  : "One way",
              ],
              ["Travel", q.mode + " " + q.model + " · " + n + " travellers"],
              [
                "Budget",
                money(q.budget) + " group · " + money(q.budget / n) + " each",
              ],
              [
                "Daily assumptions",
                money(q.food) +
                  " meals each · " +
                  money(q.room) +
                  " group room rate",
              ],
              ["Discover", interests.join(", ") || "All"],
              [
                "Exploration",
                publicMode
                  ? "Destination only"
                  : hours(q.extra) + " · up to " + q.detour + " km",
              ],
            ].map(([k, v]) => (
              <div className="review" key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
            <p>
              Route points are shared with configured research services. Prices
              are editable estimates.
            </p>
          </>
        )}
        {step === 4 && err.includes("Route unavailable") && !publicMode && (
          <div className="impact">
            <h3>Keep planning in {q.to}</h3>
            <p>
              Use your own travel time and total vehicle cost including fuel,
              tolls and parking. Both directions use the same duration. No road
              distance or roadside stops will be assumed.
            </p>
            <label>
              Minutes each way
              <input
                type="number"
                min={1}
                max={43200}
                name="minutes"
                required
              />
            </label>
            <label>
              Vehicle cost for the whole trip ₹
              <input
                type="number"
                min={0}
                max={10000000}
                name="vehicleCost"
                required
              />
            </label>
            <button id="estimatedHoliday" type="submit">
              Plan with my estimates
            </button>
          </div>
        )}
        {err && (
          <p role="alert">
            {err}{" "}
            <a href="#regions" onClick={() => persist("regionPrompt", q.to)}>
              Research {q.to} without a route →
            </a>
          </p>
        )}
        <div className="row">
          <button
            type="button"
            onClick={() => (step ? next(step - 1) : (location.hash = "home"))}
          >
            <ChevronLeft size={18} /> Back
          </button>
          <button
            type="submit"
            formNoValidate={err.includes("Route unavailable") && !publicMode}
            className="primary"
            disabled={
              step === 0 &&
              !!q.from &&
              q.from.trim().toLowerCase() === q.to.trim().toLowerCase()
            }
          >
            {step === 4 ? (err ? "Retry" : "Generate My Trip") : "Continue"}
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </form>
  );
}
