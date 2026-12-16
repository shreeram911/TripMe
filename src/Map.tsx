import { category } from "./holiday";
import Atlas from "./Atlas";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Scan, Maximize2, Minimize2 } from "lucide-react";
import type { Trip } from "./model";
import { dayGroups } from "./decisions";
import { cities } from "./data";
import { transit, length, type Candidate, type Road } from "./engine";
function section(road: Road, start: number, end: number) {
  const line = road.line.map(ll);
  const distances = [0];
  for (let i = 1; i < line.length; i++)
    distances.push(distances[i - 1] + line[i - 1].distanceTo(line[i]));
  const ratio = distances.at(-1)! / (length(road) || 1);
  const from = Math.max(0, distances.findIndex((x) => x >= start * ratio) - 1),
    to = distances.findIndex((x) => x >= end * ratio);
  return line.slice(from, to < 0 ? line.length : Math.max(from + 2, to + 1));
}
const ll = ([x, y]: number[]) => L.latLng(y, x);
function Raster({
  t,
  select,
  pos,
  focus,
  list,
  expand,
  full,
  locate,
  alternate,
  returning,
  done = [],
  current,
}: {
  t: Trip;
  select: (p: Candidate) => void;
  pos?: number[];
  focus?: Candidate;
  list: Candidate[];
  expand: () => void;
  full: boolean;
  locate: () => void;
  alternate?: Trip;
  returning: boolean;
  done?: string[];
  current?: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    towns = useRef<L.LayerGroup | null>(null),
    fit = useRef(() => {}),
    [tiles, loaded] = useState(navigator.onLine),
    cb = useRef(select);
  cb.current = select;
  useEffect(() => {
    const m = L.map(ref.current!, {
      scrollWheelZoom: true,
      zoomSnap: 0.25,
      zoomControl: false,
      attributionControl: true,
    });
    map.current = m;
    let alive = true,
      success = false;
    const hasTiles = navigator.onLine;
    loaded(hasTiles);
    if (hasTiles) {
      const layer = L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 18,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        },
      );
      let failed = 0;
      layer
        .on("loading", () => {
          failed = 0;
        })
        .on("tileload", () => {
          if (alive) {
            success = true;
          }
        })
        .on("tileerror", () => {
          if (alive) failed++;
        })
        .on("load", () => {
          if (alive) {
            loaded(success && failed === 0);
            if (failed && !success) citiesLayer.addTo(m);
          }
        })
        .addTo(m);
    }
    L.control.zoom({ position: "bottomright" }).addTo(m);
    const citiesLayer = L.layerGroup();
    for (const [name, xy] of Object.entries(cities)) {
      const el = document.createElement("span");
      el.textContent = name;
      el.className = "town";
      L.marker(ll(xy), {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ html: el, className: "", iconSize: [70, 16] }),
        zIndexOffset: -500,
      }).addTo(citiesLayer);
    }
    towns.current = citiesLayer;
    if (!hasTiles) citiesLayer.addTo(m);
    return () => {
      alive = false;
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current!;
    let alive = true;
    const existing = new Set<L.Layer>();
    m.eachLayer((layer) => {
      existing.add(layer);
    });
    const layers: Record<string, L.Layer> = {};
    if (!transit(t.q)) {
      for (const [date, events] of dayGroups(t)) {
        const areas = events
          .filter((e) => e.km > 0)
          .map((e) =>
            section(e.back ? t.r.home! : t.out, e.offset, e.offset + e.km),
          );
        if (areas.length)
          layers["Day · " + date] = L.polyline(areas, {
            color: "#735bba",
            weight: 7,
            opacity: 0.75,
          });
      }
    }
    layers["City names"] = towns.current!;
    const line = (
      r: typeof t.out,
      color: string,
      weight = 5,
      dashArray?: string,
    ) =>
      L.polyline(r.line.map(ll), {
        color,
        weight,
        dashArray,
        opacity: 0.95,
        lineCap: "round",
        lineJoin: "round",
      });
    const terminal = transit(t.q)
      ? t.r.guide?.find((a) => a.name === t.q.terminal)
      : undefined;
    const activeRoad = returning && t.r.home ? t.r.home : t.out;
    const active = terminal
      ? ({
          ...activeRoad,
          line: returning
            ? [terminal.xy, t.out.line[0]]
            : [t.out.line[0], terminal.xy],
        } as Road)
      : activeRoad;
    const selected = line(
      active,
      returning ? "#994712" : "#08785b",
      5,
      transit(t.q) ? "8 8" : undefined,
    );
    line(active, "white", 9, transit(t.q) ? "8 8" : undefined).addTo(m);
    selected.addTo(m);
    const path = selected.getElement() as SVGPathElement;
    if (
      path &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !transit(t.q)
    ) {
      const n = path.getTotalLength();
      if (n)
        path.animate(
          [
            { strokeDasharray: n + " " + n, strokeDashoffset: n },
            { strokeDasharray: n + " " + n, strokeDashoffset: 0 },
          ],
          { duration: 850 },
        );
    }
    if (!transit(t.q)) layers.Direct = line(t.r.base, "#4948a1", 4, "9 7");
    if (t.r.home)
      layers[returning ? "Outbound" : "Return"] = line(
        returning ? t.out : t.r.home,
        returning ? "#08785b" : "#a64b12",
        4,
        "7 8",
      );
    if (alternate) {
      line(alternate.out, "#6b46aa", 4, "9 7").addTo(m);
      if (alternate.r.home)
        line(alternate.r.home, "#ab436d", 4, "6 8").addTo(m);
    }
    function pin(
      xy: number[],
      text: string,
      name: string,
      cls: string,
      group: L.Map | L.LayerGroup = m,
    ) {
      const e = document.createElement("span");
      e.textContent = name;
      const content = document.createElement("span");
      content.className = "pin " + cls;
      content.textContent = text;
      return L.marker(ll(xy), {
        title: name,
        alt: name,
        icon: L.divIcon({
          html: content,
          className: "marker",
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
      })
        .addTo(group)
        .bindTooltip(e, { direction: "top", offset: [0, -14] });
    }
    pin(
      t.out.line[0],
      "A",
      t.q.boarding ? t.q.boarding + " · city marker" : t.q.from,
      "endpoint",
    ).openTooltip();
    pin(
      terminal?.xy || t.out.line.at(-1)!,
      "Z",
      terminal?.name || t.q.to,
      "endpoint finish",
    ).openTooltip();
    const chosen = returning ? t.r.returnStops || [] : t.stops;
    const nearby = L.layerGroup().addTo(m);
    layers["Nearby stops"] = nearby;
    const markers: L.Marker[] = [];

    for (const [i, a] of list.entries()) {
      const isSelected = chosen.some((b) => b.name === a.name),
        highlight = focus?.name === a.name;
      const pinA = pin(
        a.xy,
        isSelected
          ? String(chosen.findIndex((s) => s.name === a.name) + 1)
          : "+",
        a.name,
        (isSelected ? "chosen " : "") +
          (highlight ? "highlight " : "") +
          (done.includes((returning ? "back" : "out") + a.name)
            ? "visited"
            : current === (returning ? "back" : "out") + a.name
              ? "inProgress"
              : ""),
        isSelected ? m : nearby,
      );
      pinA.on("click", () => cb.current(a));
      if (highlight) pinA.setZIndexOffset(1000).openTooltip();
      markers.push(pinA);
    }
    for (const [title, regex, icon] of [
      ["Stays", /hotel|guest_house/, "H"],
      ["Food", /cafe|restaurant/, "🍴"],
      ["Fuel & EV", /fuel|charging/, "⚡"],
      ["Viewpoints", /viewpoint/, "◉"],
    ] as const) {
      const data = t.r.services?.filter((p) => regex.test(p.kind)) || [];
      if (!data.length) continue;
      const group = L.layerGroup();
      for (const a of data) pin(a.xy, icon, a.name, "service", group);
      layers[title] = group;
    }
    const control = L.control
      .layers({}, layers, { position: "topleft" })
      .addTo(m);
    const bounds = selected.getBounds();
    if (!transit(t.q) && t.out.line.length > 4) {
      const p = active.line[Math.floor(active.line.length * 0.17)];
      pin(
        p,
        t.q.mode === "EV"
          ? "⚡"
          : ["Scooter", "Motorcycle"].includes(t.q.mode)
            ? "🏍"
            : "🚙",
        t.q.mode + " · route illustration",
        "vehicle",
      );
    }
    fit.current = () => {
      if (!bounds.isValid()) return;
      m.invalidateSize();
      m.fitBounds(bounds, { padding: [48, 48], maxZoom: 13, animate: false });
    };
    function separatePins() {
      const used: L.Point[] = [
        m.latLngToLayerPoint(ll(t.out.line[0])),
        m.latLngToLayerPoint(ll(t.out.line.at(-1)!)),
      ];
      const order = markers
        .slice()
        .sort(
          (a, b) =>
            Number(b.options.title === focus?.name) -
            Number(a.options.title === focus?.name),
        );
      for (const marker of order) {
        const el = marker.getElement()?.firstElementChild as HTMLElement | null;
        if (!el) continue;
        const origin = m.latLngToLayerPoint(marker.getLatLng());
        const point = origin.clone();
        while (used.some((other) => point.distanceTo(other) < 32))
          point.x += 34;
        el.style.translate = point.x - origin.x + "px 0";
        used.push(point);
      }
    }
    m.on("zoomend overlayadd", separatePins);
    fit.current();
    separatePins();
    if (pos) {
      pin(pos, "●", "Your location", "here");
      m.setView(ll(pos), 12);
    } else if (focus)
      m.setView(ll(focus.xy), Math.max(11, m.getZoom()), { animate: false });
    const obs = new ResizeObserver(() => {
      if (!alive) return;
      m.invalidateSize();
      if (!focus && !pos) fit.current();
    });
    obs.observe(ref.current!);
    return () => {
      alive = false;
      obs.disconnect();
      m.off("zoomend overlayadd", separatePins);
      control.remove();
      m.eachLayer((layer) => {
        if (
          !existing.has(layer) &&
          !(layer instanceof L.Renderer) &&
          layer !== towns.current &&
          !towns.current?.hasLayer(layer)
        )
          m.removeLayer(layer);
      });
    };
  }, [
    t.out,
    t.r.home,
    pos,
    focus,
    alternate,
    returning,
    list.map((p) => p.name).join("|"),
    t.r.services,
    t.q,
    t.stops,
    t.r.returnStops,
    done,
    current,
  ]);
  return (
    <div className="geo">
      <div className="mapView" ref={ref} aria-label="Interactive journey map" />
      <div className="mapButtons">
        <button title="Fit route" onClick={() => fit.current()}>
          <Scan />
        </button>
        <button title="My location" onClick={locate}>
          <LocateFixed />
        </button>
        <button
          title={full ? "Exit fullscreen" : "Fullscreen map"}
          onClick={expand}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      {!tiles && (
        <div className="noTiles">
          Map tiles unavailable ·{" "}
          {transit(t.q) ? "endpoints only" : "saved road geometry"}
        </div>
      )}
    </div>
  );
}

export default function MapView(p: Parameters<typeof Raster>[0]) {
  const { t, returning } = p,
    back = returning && !!t.r.home,
    r = back ? t.r.home! : t.out,
    s = back ? t.r.returnStops || [] : t.stops;
  const stops = [
    ...s,
    { name: back ? t.q.from : t.q.to, kind: "Terminal", xy: r.line.at(-1)! },
  ];
  const pins = [
    {
      name: back ? t.q.to : t.q.from,
      kind: "Start",
      xy: r.line[0],
      badge: "A",
      state: "main",
    },
    ...stops.map((a, i) => {
      const id = (back ? "back" : "out") + a.name;
      return {
        ...a,
        badge: String(i + 1),
        state:
          id === p.current ? "now" : p.done?.includes(id) ? "past" : "main",
      };
    }),
    ...p.list.filter((a) => !s.some((b) => b.name === a.name)),
    ...(t.r.services || []).map((a) => ({ ...a, kind: category(a.kind) })),
  ];
  const paths = transit(t.q)
    ? []
    : [
        { line: r.line, color: back ? "#7656bc" : "#08785b" },
        ...(p.alternate
          ? [{ line: p.alternate.out.line, color: "#db821d" }]
          : []),
      ];
  return (
    <Atlas
      full={p.full}
      pins={pins}
      paths={paths}
      pos={p.pos}
      focus={p.focus?.xy || p.pos}
      choose={(a) => {
        const v = [...s, ...p.list].find((v) => v.name === a.name);
        if (v) p.select(v);
        else
          window.open(
            "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent([...a.xy].reverse().join(",")),
            "_blank",
            "noopener",
          );
      }}
      expand={p.expand}
      locate={p.locate}
      fallback={<Raster {...p} />}
    />
  );
}
