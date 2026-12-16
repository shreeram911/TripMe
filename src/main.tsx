import Search from "./Search";
import JourneyPreview from "./JourneyPreview";
import { Guide, Story, SavedStops, Connections } from "./Guide";
import { score } from "./engine";
import { removePhotos } from "./Extras";
import React, { useState as state, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  MapPin,
  CircleDot,
  ArrowRight,
  ArrowLeftRight,
  Globe2,
  ChevronDown,
  Compass,
  Heart,
  Bookmark,
  Route,
  Car,
  Box,
  LocateFixed,
  X,
  Sun,
  Moon,
  Sparkles,
  CalendarDays,
  Users,
  Settings2,
  ArrowUpRight,
  Map as MapIcon,
  House,
  UserRound,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource/dm-serif-display";
import "@fontsource/dm-serif-display/400-italic.css";
import "./style.css";
import "./premium.css";
import { cities, featured, guides, places } from "./data";
import { initial, modes, plan, research, validate, type Input } from "./engine";
import { load, persist, money, mapLink, type Trip } from "./model";
const Regions = lazy(() => import("./Regions"));
const World = lazy(() => import("./World")),
  Account = lazy(() => import("./Account"));
const labels = [
  [
    "Home",
    "Explore",
    "My trips",
    "Saved",
    "Sign in",
    "Don’t just travel.",
    "Discover along",
    "the way.",
    "Plan My Trip",
    "Starting point",
    "Destination",
    "Where from?",
    "Where to?",
    "Popular destinations",
  ],
  [
    "होम",
    "खोजें",
    "मेरी यात्राएँ",
    "सहेजे गए",
    "लॉग इन",
    "सिर्फ़ यात्रा नहीं।",
    "रास्ते में भी",
    "खोजें।",
    "यात्रा बनाएँ",
    "शुरुआत",
    "मंज़िल",
    "कहाँ से?",
    "कहाँ तक?",
    "लोकप्रिय जगहें",
  ],
  [
    "ಮುಖಪುಟ",
    "ಅನ್ವೇಷಿಸಿ",
    "ನನ್ನ ಪ್ರವಾಸ",
    "ಉಳಿಸಿದವು",
    "ಲಾಗಿನ್",
    "ಪ್ರಯಾಣದ ಜೊತೆಗೆ",
    "ದಾರಿಯಲ್ಲೂ",
    "ಅನ್ವೇಷಿಸಿ.",
    "ಯೋಜಿಸಿ",
    "ಆರಂಭ",
    "ಗಮ್ಯಸ್ಥಾನ",
    "ಎಲ್ಲಿಂದ?",
    "ಎಲ್ಲಿಗೆ?",
    "ಜನಪ್ರಿಯ ಸ್ಥಳಗಳು",
  ],
];
const Directions = lazy(() => import("./Directions"));
const pages = ["home", "explore", "trips", "saved"];
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
function App() {
  const [path, setPath] = state(
      (/access_token=|error_description=/.test(location.hash)
        ? "account"
        : location.hash.slice(1)) || "home",
    ),
    [lang, setLang] = state(load("lang", 0)),
    [dark, theme] = state(load("dark", false)),
    [q, set] = state<Input>({ ...initial, date: today() }),
    [saved, save] = state<string[]>(load("saved", [])),
    [trips, store] = state<Trip[]>(load("trips", [])),
    [garage, park] = state<Input[]>(load("garage", [])),
    [err, error] = state(""),
    [busy, status] = state(""),
    [controller, control] = state<AbortController>(),
    [world, view] = state(false),
    [online, network] = state(navigator.onLine),
    [filter, filterBy] = state(""),
    [update, ready] = state<ServiceWorker>();
  const l = labels[lang],
    trip = trips.find((t) => t.id === path.replace(/^directions\//, "")),
    i = featured.indexOf(path);
  useEffect(() => {
    const nav = () => {
        setPath(location.hash.slice(1) || "home");
        window.scrollTo(0, 0);
        error("");
      },
      net = () => network(navigator.onLine);
    window.addEventListener("hashchange", nav);
    window.addEventListener("online", net);
    window.addEventListener("offline", net);
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").then((r) => {
        if (r.waiting) ready(r.waiting);
        r.update().catch(() => {});
        r.onupdatefound = () => {
          const sw = r.installing;
          if (sw)
            sw.onstatechange = () => {
              if (
                sw.state === "installed" &&
                navigator.serviceWorker.controller
              )
                ready(sw);
            };
        };
      });
  }, []);
  useEffect(() => {
    document.documentElement.lang = ["en", "hi", "kn"][lang];
    persist("lang", lang);
    document.body.className = dark ? "dark" : "";
    persist("dark", dark);
  }, [lang, dark]);
  function patch(v: Partial<Input>) {
    set({ ...q, ...v });
    error("");
  }
  function write(t: Trip) {
    const all = [t, ...trips.filter((a) => a.id !== t.id)];
    store(all);
    persist("trips", all);
  }
  function go(to: string, from = q.from) {
    patch({ from, to });
    location.hash = "plan";
  }
  function like(n: string) {
    const a = saved.includes(n) ? saved.filter((s) => s !== n) : [...saved, n];
    save(a);
    persist("saved", a);
  }
  function gps() {
    navigator.geolocation.getCurrentPosition(
      (p) =>
        patch({
          from:
            p.coords.latitude.toFixed(4) + "," + p.coords.longitude.toFixed(4),
        }),
      () => error("Location unavailable. Enter your starting point."),
    );
  }
  function fields() {
    return (
      <>
        <label>
          <CircleDot />
          {l[9]}
          <Search
            placeholder={l[11]}
            value={q.from}
            update={(from, originMatch) => patch({ from, originMatch })}
          />
          <button
            type="button"
            className="locate"
            aria-label="Use my location"
            onClick={gps}
          >
            <LocateFixed size={18} />
          </button>
        </label>
        <button
          type="button"
          aria-label="Swap locations"
          className="swap"
          onClick={() =>
            patch({
              from: q.to,
              to: q.from,
              originMatch: q.targetMatch,
              targetMatch: q.originMatch,
            })
          }
        >
          <ArrowLeftRight size={17} />
        </button>
        <label>
          <MapPin />
          {l[10]}
          <Search
            placeholder={l[12]}
            value={q.to}
            update={(to, targetMatch) => patch({ to, targetMatch })}
          />
        </label>
      </>
    );
  }
  const currentInput = q;
  async function submit(e: React.FormEvent, custom?: Input) {
    const q = custom || currentInput;
    e.preventDefault();
    error("");
    try {
      validate(q);
      if (path !== "plan") {
        location.hash = "plan";
        return;
      }
      const c = new AbortController();
      control(c);
      const r = await research(q, c.signal, status);
      c.signal.throwIfAborted();
      status("Optimising the itinerary");
      const ranked = r.options
        .filter(
          (p) =>
            p.add <= q.detour &&
            p.delay + p.minutes <= q.extra &&
            plan(q, r, p.route, [p]).total <= q.budget &&
            !plan(q, r, p.route, [p]).warnings.some(
              (w) => w.startsWith("Outside opening") || w.includes("too early"),
            ),
        )
        .sort(
          (a, b) =>
            Number(b.name.toLowerCase().includes(q.must.toLowerCase())) -
              Number(a.name.toLowerCase().includes(q.must.toLowerCase())) ||
            score(b, q) - score(a, q) ||
            a.delay - b.delay,
        );
      const stops = ranked.slice(0, 1);
      const t: Trip = {
        id: crypto.randomUUID(),
        q,
        r,
        out: stops[0]?.route || r.base,
        stops,
        packing: [],
        expenses: [],
        done: [],
        history: [],
        journal: "",
      };
      plan(q, r, t.out, stops);
      write(t);
      location.hash = t.id;
    } catch (e) {
      error(
        e instanceof Error && e.name === "AbortError"
          ? "Cancelled. Your choices are saved."
          : e instanceof Error
            ? e.message
            : "Please try again.",
      );
    } finally {
      status("");
    }
  }
  function input(k: keyof Input, label: string, min = 0, max = 10000000) {
    const numeric = typeof q[k] === "number";
    return (
      <label key={k}>
        {label}
        <input
          type={
            numeric
              ? "number"
              : k === "date" || k === "back"
                ? "date"
                : k === "time"
                  ? "time"
                  : "text"
          }
          required={numeric || k === "date" || k === "time"}
          min={numeric ? min : k === "back" ? q.date : undefined}
          max={numeric ? max : undefined}
          step={
            ["mileage", "rate", "capacity", "tank"].includes(k)
              ? ".01"
              : undefined
          }
          value={String(q[k])}
          onChange={(e) =>
            patch({ [k]: numeric ? +e.target.value : e.target.value })
          }
        />
      </label>
    );
  }
  function cards(names: string[]) {
    return (
      <div className="cards">
        {names.map((n) => (
          <article key={n}>
            <a href={"#" + n}>
              <img
                src={"/" + featured.indexOf(n) + ".webp"}
                alt={n + " · illustration"}
              />
              <div>
                <small>
                  <MapPin size={14} />
                  {n === "Goa" ? "Goa" : "Karnataka"}, India
                </small>
                <h3>{n}</h3>
              </div>
            </a>
            <button
              className="fav"
              aria-label={"Save " + n}
              aria-pressed={saved.includes(n)}
              onClick={() => like(n)}
            >
              <Heart size={19} fill={saved.includes(n) ? "#e55237" : "none"} />
            </button>
          </article>
        ))}
      </div>
    );
  }
  function routes() {
    return (
      <div className="grid">
        {[
          ["Bagalkot", "Goa"],
          ["Bengaluru", "Mysuru"],
          ["Bengaluru", "Coorg"],
          ["Bengaluru", "Hampi"],
        ].map(([a, b]) => (
          <button key={b} className="panel" onClick={() => go(b, a)}>
            <Route />
            {a} → {b}
            <ArrowUpRight />
          </button>
        ))}
      </div>
    );
  }
  const nav = pages.map((n, j) => {
    const Icon = [House, Compass, MapIcon, Bookmark][j];
    return (
      <a key={n} className={path === n ? "active" : ""} href={"#" + n}>
        <Icon size={18} />
        {l[j]}
      </a>
    );
  });
  const brand = (
    <a className="brand" href="#home">
      <img src="/logo.svg" alt="" />
      Trip<span>Me</span>
    </a>
  );
  return (
    <>
      <header className={trip ? "compact" : ""}>
        {brand}
        <nav>
          {nav}
          <a href="#directions">
            <Route size={18} />
            Directions
          </a>
        </nav>
        <aside>
          <button
            className="theme"
            aria-label="Toggle theme"
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <label className="lang">
            <Globe2 size={18} />
            {["EN", "हिं", "ಕ"][lang]}
            <ChevronDown size={14} />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(+e.target.value)}
            >
              {["English", "हिन्दी", "ಕನ್ನಡ"].map((n, j) => (
                <option key={n} value={j}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <a className="primary" href="#account">
            <UserRound size={17} />
            {import.meta.env.VITE_SUPABASE_URL ? l[4] : "Account"}
          </a>
        </aside>
      </header>
      {!online && <div className="offline">Offline · saved on device</div>}
      {update && (
        <button
          className="update"
          onClick={() => {
            navigator.serviceWorker.oncontrollerchange = () =>
              location.reload();
            update.postMessage("update");
          }}
        >
          Update TripMe
        </button>
      )}
      <datalist id="cities">
        {Object.keys(cities).map((n) => (
          <option key={n}>{n}</option>
        ))}
      </datalist>
      <main className={trip ? "workMain" : path}>
        <Suspense fallback={<p>Opening TripMe…</p>}>
          {trip || path === "directions" ? (
            <Directions
              key={trip?.id || "new"}
              trip={trip}
              trips={trips}
              write={write}
              edit={(v) => {
                set(v);
                location.hash = "plan";
              }}
            />
          ) : path.startsWith("directions/") || /^[0-9a-f-]{36}$/.test(path) ? (
            <p>
              Trip unavailable on this device. <a href="#trips">My trips</a>
            </p>
          ) : path === "home" ? (
            <>
              <section className="landing">
                <div className="headline">
                  <small className="eyebrow">
                    <Route size={18} /> DISCOVER INDIA BY ROAD
                  </small>
                  <h1>
                    {l[5]}
                    <br />
                    <em>
                      {lang === 0 ? (
                        <>
                          Discover <span>along the way.</span>
                        </>
                      ) : (
                        l[6] + " " + l[7]
                      )}
                    </em>
                  </h1>
                  <p>
                    Uncover hidden gems between two places. See how each stop
                    changes your route, time and budget.
                  </p>
                  <a className="tour" href="#directions">
                    <Route size={19} />
                    Open route map
                  </a>{" "}
                  <a className="tour" href="#plan">
                    <Compass size={19} /> Start planning{" "}
                    <ArrowUpRight size={15} />
                  </a>
                </div>
                <div className="island">
                  <Suspense
                    fallback={
                      <img
                        className="fallback"
                        src="/world.webp"
                        alt="Mountain road illustration"
                      />
                    }
                  >
                    <World />
                  </Suspense>
                </div>
              </section>
              <form className="bar search" onSubmit={submit}>
                {fields()}
                <label className="leave">
                  <CalendarDays /> Departure
                  <input
                    type="date"
                    value={q.date}
                    required
                    onChange={(e) => patch({ date: e.target.value })}
                  />
                </label>
                <button className="primary">
                  {l[8]} <ArrowRight size={20} />
                </button>
              </form>
              {err && <p role="alert">{err}</p>}
              <div className="quick">
                <b>Try a route</b>
                {[
                  "Bagalkot → Goa",
                  "Bengaluru → Mysuru",
                  "Bengaluru → Coorg",
                ].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      const [from, to] = n.split(" → ");
                      patch({ from, to });
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <a
                className="tripExplore"
                href="#regions"
                onClick={() => persist("regionPrompt", "")}
              >
                Explore a region or find a quick getaway →
              </a>
              <Story
                patch={patch}
                go={go}
                cards={cards(featured)}
                routes={routes()}
                heading={l[13]}
              />
            </>
          ) : path === "connections" ? (
            <Connections />
          ) : path === "plan" ? (
            <Guide
              q={q}
              patch={patch}
              fields={fields()}
              input={input}
              submit={submit}
              err={err}
              busy={busy}
              cancel={() => controller?.abort()}
              garage={garage}
              save={() => {
                const all = [
                  { ...initial, ...vehicle(q) },
                  ...garage.filter((g) => g.model !== q.model),
                ];
                park(all);
                persist("garage", all);
              }}
              restore={(g) => patch(vehicle(g))}
            />
          ) : path === "regions" ? (
            <Regions
              write={write}
              open={(to, days) => {
                const date = today();
                set({
                  ...initial,
                  date,
                  from: q.from === to ? "" : q.from,
                  to,
                  purpose: "Destination holiday",
                  back: new Date(Date.parse(date) + (days - 1) * 86400000)
                    .toISOString()
                    .slice(0, 10),
                  returnTime: "20:00",
                });
                location.hash = "plan";
              }}
            />
          ) : path === "explore" ? (
            <>
              <h2>Explore India</h2>
              <a
                className="tripExplore"
                href="#regions"
                onClick={() => persist("regionPrompt", "")}
              >
                Regional explorer · Quick getaway · Multi-destination →
              </a>
              <input
                placeholder="Find a place"
                value={filter}
                onChange={(e) => filterBy(e.target.value)}
              />
              {cards(
                featured.filter((n) =>
                  n.toLowerCase().includes(filter.toLowerCase()),
                ),
              )}
              <h2>Stops along the way</h2>
              <div className="grid">
                {places
                  .filter((p) =>
                    p.name.toLowerCase().includes(filter.toLowerCase()),
                  )
                  .map((p) => (
                    <a
                      className="panel"
                      href={mapLink(p.name + " India")}
                      target="_blank"
                      rel="noreferrer"
                      key={p.name}
                    >
                      {p.name} · {p.kind} ↗
                    </a>
                  ))}
              </div>
              <h2>Route explorer</h2>
              {routes()}
            </>
          ) : i >= 0 ? (
            <section className="page">
              <img
                className="cover"
                src={"/" + i + ".webp"}
                alt={path + " illustration"}
              />
              <h2>{path}</h2>
              <p>{guides[i]}</p>
              <div className="chips">
                <button
                  className="primary"
                  onClick={() => go(path, "Bengaluru")}
                >
                  Plan from Bengaluru
                </button>
                <button onClick={() => like(path)}>
                  {saved.includes(path) ? "Unsave" : "Save destination"}
                </button>
                <a href={mapLink(path + " India")}>Open map ↗</a>
              </div>
            </section>
          ) : path === "saved" ? (
            <>
              <SavedStops />
              <h2>Saved destinations</h2>
              {saved.length ? (
                cards(saved)
              ) : (
                <a href="#explore">Explore destinations to save →</a>
              )}
            </>
          ) : path === "trips" ? (
            <>
              <div className="row">
                <h2>My trips</h2>
                <a href="#plan">New trip +</a>
              </div>
              <p>
                Saved on this device. Anyone with access to this browser profile
                can see them.
              </p>
              {trips.map((t) => (
                <div className="savedJourney" key={t.id}>
                  <a href={"#" + t.id}>
                    <JourneyPreview trip={t} />
                  </a>
                  <button
                    onClick={() => {
                      if (confirm("Delete this device copy?")) {
                        const a = trips.filter((v) => v !== t);
                        store(a);
                        persist("trips", a);
                        localStorage.removeItem("version" + t.id);
                        localStorage.removeItem("journey-" + t.id);
                        localStorage.removeItem("directions-" + t.id);
                        void window.caches?.delete(
                          "offline-directions-" + t.id,
                        );
                        removePhotos(t.id).catch(() =>
                          alert("Could not remove local photos."),
                        );
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
              {!trips.length && routes()}
            </>
          ) : path === "account" ? (
            <Account trips={trips} write={write} />
          ) : (
            <Help />
          )}
        </Suspense>
      </main>
      <footer>
        {brand}
        <a href="#help">Help & install</a>
        <a href="#connections">Data providers</a>
        <a href="#help">Sources & privacy</a>
        <button aria-label="Toggle colour theme" onClick={() => theme(!dark)}>
          {dark ? <Sun /> : <Moon />}
        </button>
      </footer>
      <nav className="mobile">{nav}</nav>
    </>
  );
}
function vehicle({
  mode,
  model,
  mileage,
  rate,
  range,
  capacity,
  charge,
  tank,
  rest,
  speed,
  maxDrive,
}: Input) {
  return {
    mode,
    model,
    mileage,
    rate,
    range,
    capacity,
    charge,
    tank,
    rest,
    speed,
    maxDrive,
  };
}
function Help() {
  return (
    <section className="page">
      <h2>Travel with TripMe</h2>
      <h3>Install & use offline</h3>
      <p>
        In Chrome or Edge choose Install app from the menu. On iPhone or iPad
        use Safari → Share → Add to Home Screen. Load once online first. Saved
        trips, packing and expenses work locally. Maps and new research need
        connectivity.
      </p>
      <h3>Sources & accuracy</h3>
      <p>
        Road estimates from <a href="https://project-osrm.org/">OSRM</a> or
        openrouteservice using{" "}
        <a href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors, ODbL
        </a>
        . Place coordinates are approximate. Destination images are AI
        illustrations. Time, energy and costs are planning assumptions. Verify
        roads, access, opening hours, fuel and accommodation independently. No
        bookings or background tracking.
      </p>
      <h3>Privacy & terms</h3>
      <p>
        Guest data stays in this browser. Route requests can send locations to
        the server and configured providers. Maps request external tiles.
        Assistant requests may send trip details to the configured AI provider.
        Cloud copies are opt-in. Deleting local data leaves cloud copies intact.
        Use estimates at your discretion.
      </p>
      <button
        onClick={() => {
          if (
            confirm(
              "Clear all local TripMe trips, photos, garage and saved places?",
            )
          ) {
            for (const k of [
              "trips",
              "garage",
              "saved",
              "savedStops",
              "regionalSaved",
              "regionPrompt",
            ])
              localStorage.removeItem(k);
            for (const k of Object.keys(localStorage))
              if (/^(version|journey-|directions-)[0-9a-f-]{36}$/.test(k))
                localStorage.removeItem(k);
            return void Promise.all([
              removePhotos(),
              window.caches
                ?.keys()
                .then((keys) =>
                  Promise.all(
                    keys
                      .filter((k) => k.startsWith("offline-directions-"))
                      .map((k) => caches.delete(k)),
                  ),
                ),
            ])
              .then(() => location.reload())
              .catch(() => alert("Photo storage unavailable"));
          }
        }}
      >
        Clear device data
      </button>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
