import Atlas from "./Atlas";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { type Site, type Move } from "./holiday";
import { view } from "./journey";
function Raster({
  sites,
  moves = [],
  choose,
  done = [],
  current,
  pos,
  expand,
}: {
  sites: Site[];
  moves?: Move[];
  choose: (s: Site) => void;
  done?: string[];
  current?: string;
  pos?: number[];
  expand?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    cb = useRef(choose);
  const [missing, notice] = useState(false);
  const [attempt, retry] = useState(0);
  const location = useRef<L.CircleMarker | undefined>(undefined);
  const map = useRef<L.Map | undefined>(undefined);
  cb.current = choose;
  const key = JSON.stringify([
    sites.map((a) => [a.name, a.kind, a.xy]),
    moves.map((a) => [a.id, a.line?.length]),
    done,
    current,
    attempt,
  ]);
  useEffect(() => {
    const m = L.map(ref.current!, { zoomControl: false, zoomSnap: 0.25 });
    const ll = (a: number[]) => L.latLng(a[1], a[0]);
    const points: L.LatLng[] = [];
    const fit = () => {
      m.invalidateSize();
      if (points.length)
        m.fitBounds(L.latLngBounds(points), {
          padding: [38, 38],
          maxZoom: 15,
          animate: false,
        });
      else m.setView([15, 76], 6);
    };
    L.control.zoom({ position: "bottomright" }).addTo(m);
    map.current = m;
    notice(!navigator.onLine);
    if (navigator.onLine)
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      })
        .on("tileerror", () => notice(true))
        .addTo(m);
    const seen = new Map<string, string[]>();
    for (const [i, v] of moves.entries()) {
      if (v.line) {
        L.polyline(v.line.map(ll), {
          color: done.includes(v.id)
            ? "#81938e"
            : v.id === current
              ? "#d96b15"
              : "#08785b",
          weight: 5,
        }).addTo(m);
        points.push(...v.line.map(ll));
      }
      const a = seen.get(v.to.name) || [];
      a.push(String(i + 1));
      seen.set(v.to.name, a);
    }
    for (const a of sites) {
      if (a.xy.length !== 2) continue;
      const pt = ll(a.xy),
        numbers = seen.get(a.name);
      if (!moves.length || numbers || a === moves[0]?.from) points.push(pt);
      const ids = moves.filter((v) => v.to.name === a.name).map((v) => v.id);
      const main = !!numbers || !moves.length;
      const icon = document.createElement("span");
      icon.className =
        "atlasPin " +
        (ids.includes(current || "-")
          ? "now"
          : ids.length && ids.every((id) => done.includes(id))
            ? "past"
            : main
              ? "main"
              : "");
      icon.textContent =
        numbers?.join("·") ||
        (
          {
            Stay: "H",
            Food: "F",
            Terminal: "T",
            Fuel: "⚡",
            Parking: "P",
          } as Record<string, string>
        )[a.kind] ||
        (main ? "●" : "+");
      const popup = document.createElement("div");
      const open = document.createElement("button");
      open.textContent = a.name + " →";
      open.onclick = () => cb.current(a);
      const link = document.createElement("a");
      link.href = view(a);
      link.textContent = "View in Google Maps ↗";
      link.target = "_blank";
      link.rel = "noreferrer";
      popup.append(open, document.createElement("br"), link);
      L.marker(pt, {
        title: a.name,
        zIndexOffset: main ? 500 : 0,
        icon: L.divIcon({
          className: "atlasMarker",
          html: icon,
          iconSize: [26, 26],
        }),
      })
        .addTo(m)
        .bindPopup(popup);
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      map.current = undefined;
      location.current = undefined;
      m.remove();
    };
  }, [key]);
  useEffect(() => {
    if (!pos) {
      location.current?.remove();
      location.current = undefined;
      return;
    }
    if (!map.current) return;
    const point = L.latLng(pos[1], pos[0]);
    if (location.current) location.current.setLatLng(point);
    else
      location.current = L.circleMarker(point, {
        color: "#2876e2",
        radius: 8,
      }).addTo(map.current);
  }, [key, pos]);
  return (
    <div className="geo">
      <div className="mapView" ref={ref} aria-label="Local sightseeing map" />
      {missing && (
        <button
          style={{
            position: "absolute",
            left: 10,
            top: 10,
            zIndex: 501,
            background: "#fff",
            color: "#174637",
            borderRadius: 12,
            fontSize: 12,
            padding: "6px 10px",
          }}
          onClick={() => retry((n) => n + 1)}
        >
          Map tiles unavailable · Retry
        </button>
      )}
      {expand && (
        <div className="mapButtons">
          <button aria-label="Toggle fullscreen" onClick={expand}>
            ⛶
          </button>
        </div>
      )}
    </div>
  );
}

export default function LocalMap(p: Parameters<typeof Raster>[0]) {
  const moves = p.moves || [];
  const pins = p.sites.map((a) => {
    const stops = moves
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => m.to.name === a.name);
    return {
      ...a,
      badge:
        stops.map(({ i }) => i + 1).join("·") ||
        (moves[0]?.from.name === a.name ? "A" : ""),
      state: stops.some(({ m }) => m.id === p.current)
        ? "now"
        : stops.length
          ? stops.every(({ m }) => p.done?.includes(m.id))
            ? "past"
            : "main"
          : "",
    };
  });
  return (
    <Atlas
      pins={pins}
      paths={moves
        .filter((m) => m.line)
        .map((m) => ({
          line: m.line!,
          color: p.done?.includes(m.id)
            ? "#82908b"
            : m.id === p.current
              ? "#ec6d10"
              : undefined,
        }))}
      pos={p.pos}
      choose={p.choose}
      expand={p.expand}
      fallback={<Raster {...p} />}
    />
  );
}
