import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { setWorkerUrl } from "maplibre-gl";
setWorkerUrl(workerUrl);
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Map as GL,
  Marker,
  NavigationControl,
  LngLatBounds,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Site } from "./holiday";
import { view } from "./journey";
import "./nav.css";
type Pin = Pick<Site, "name" | "kind" | "xy"> & {
  badge?: string;
  state?: string;
};
const ll = (p: number[]) => [p[0], p[1]] as [number, number];
type Path = { line: number[][]; color?: string };
export default function Atlas({
  directions = false,
  pins,
  paths,
  choose,
  pos,
  heading = 0,
  follow = false,
  recenter = 0,
  full,
  expand,
  locate,
  fallback,
  focus,
}: {
  directions?: boolean;
  pins: Pin[];
  paths: Path[];
  choose?: (a: Pin) => void;
  pos?: number[];
  heading?: number;
  follow?: boolean;
  recenter?: number;
  full?: boolean;
  expand?: () => void;
  locate?: () => void;
  fallback?: ReactNode;
  focus?: number[];
}) {
  const target = useRef<HTMLDivElement>(null),
    ref = useRef<GL | null>(null),
    vehicle = useRef<Marker | null>(null),
    auto = useRef(true),
    cb = useRef(choose);
  cb.current = choose;
  const [connected, online] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => {
      online(navigator.onLine);
      if (navigator.onLine) {
        fail(false);
        warn(false);
      }
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const [dark, theme] = useState(
      directions || document.body.classList.contains("dark"),
    ),
    [tilt, pitch] = useState(false),
    [failed, fail] = useState(false),
    [ready, load] = useState(0),
    [error, warn] = useState(false);
  const style = dark
    ? "https://tiles.openfreemap.org/styles/dark"
    : import.meta.env.VITE_MAP_STYLE_URL ||
      "https://tiles.openfreemap.org/styles/liberty";
  const fit = useRef(() => {});
  const shape = JSON.stringify(
    paths.map((p) => [
      p.line.length,
      p.line[0],
      p.line.at(-1),
      p.line[Math.floor(p.line.length / 2)],
    ]),
  );
  const pinsKey = JSON.stringify(
    pins.map((p) => [p.name, p.kind, p.xy, p.badge, p.state]),
  );
  useEffect(() => {
    if (failed && fallback) return;
    let m: GL;
    try {
      m = new GL({
        container: target.current!,
        style:
          !connected || failed
            ? {
                version: 8,
                sources: {},
                layers: [
                  {
                    id: "plain",
                    type: "background",
                    paint: { "background-color": "#dce7e4" },
                  },
                ],
              }
            : style,
        center: [77, 19],
        zoom: 5,
        attributionControl: { compact: true },
      });
    } catch {
      fail(true);
      return;
    }
    ref.current = m;
    const timer = setTimeout(() => {
      if (!m.isStyleLoaded() && !m.getSource("journey")) fail(true);
    }, 14000);
    m.on("error", () => {
      warn(true);
      if (!m.getStyle() && !fallback) fail(true);
    });
    m.on("idle", () => {
      if (m.isStyleLoaded() && !failed) warn(false);
    });
    m.on("dragstart", () => (auto.current = false));
    m.on("style.load", () => {
      clearTimeout(timer);
      m.addSource("journey", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      m.addLayer({
        id: "border",
        type: "line",
        source: "journey",
        paint: {
          "line-width": 9,
          "line-color": "#ffffff",
          "line-opacity": 0.78,
        },
      });
      m.addLayer({
        id: "path",
        type: "line",
        source: "journey",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-width": 5, "line-color": ["get", "color"] },
      });
      load((n) => n + 1);
    });
    m.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    const observer = new ResizeObserver(() => {
      m.resize();
      if (directions && !focus) fit.current();
    });
    observer.observe(target.current!);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      vehicle.current?.remove();
      vehicle.current = null;
      ref.current = null;
      m.remove();
    };
  }, [style, failed, connected]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const markers = pins
      .filter((a) => a.xy.length === 2)
      .slice(0, 140)
      .map((a) => {
        const el = document.createElement("button");
        el.type = "button";
        el.title = a.name;
        el.setAttribute("aria-label", a.name);
        el.className = "tripPin " + (a.state || "");
        el.textContent =
          a.badge ||
          (
            {
              Food: "F",
              Stay: "H",
              Terminal: "T",
              Parking: "P",
              Fuel: "⚡",
              Hospital: "✚",
              Toilet: "WC",
            } as Record<string, string>
          )[a.kind] ||
          "+";
        if (directions) {
          if (a.badge) {
            el.classList.add("waypoint");
            if (a.state === "end") el.classList.add("destination");
            el.textContent = a.badge;
            const label = document.createElement("span");
            label.textContent = a.name.split(",")[0].slice(0, 25);
            el.append(label);
          } else {
            el.classList.add("suggestion");
            el.textContent =
              ({ Stay: "H", Fuel: "⛽", Food: "F" } as Record<string, string>)[
                a.kind
              ] || "+";
          }
        }
        el.onclick = () =>
          cb.current
            ? cb.current(a)
            : window.open(view(a), "_blank", "noopener");
        return new Marker({ element: el }).setLngLat(ll(a.xy)).addTo(m);
      });
    function separate() {
      if (!m) return;
      const placed: { x: number; y: number }[] = [];
      for (const marker of markers) {
        const origin = m.project(marker.getLngLat());
        let dx = 0,
          dy = 0;
        for (
          let n = 0;
          !(directions && marker.getElement().classList.contains("waypoint")) &&
          n < 12 &&
          placed.some(
            (p) => Math.hypot(p.x - origin.x - dx, p.y - origin.y - dy) < 28,
          );
          n++
        ) {
          dx = Math.round(Math.cos(n * 2.4) * 32 * (1 + Math.floor(n / 6)));
          dy = Math.round(Math.sin(n * 2.4) * 32 * (1 + Math.floor(n / 6)));
        }
        placed.push({ x: origin.x + dx, y: origin.y + dy });
        marker.getElement().style.translate = dx + "px " + dy + "px";
      }
    }
    separate();
    m.on("moveend", separate);
    return () => {
      m.off("moveend", separate);
      markers.forEach((v) => v.remove());
    };
  }, [pinsKey, style, failed, connected]);
  useEffect(() => {
    const m = ref.current;
    if (!m || !m.getStyle()) return;
    const source = m.getSource("journey") as GeoJSONSource | undefined;
    if (source)
      source.setData({
        type: "FeatureCollection",
        features: paths
          .filter((p) => p.line.length > 1)
          .map((p) => ({
            type: "Feature",
            properties: { color: p.color || "#007e68" },
            geometry: { type: "LineString", coordinates: p.line },
          })),
      });
  }, [paths, ready]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    fit.current = () => {
      const bounds = new LngLatBounds();
      const selected = pins.filter((p) => p.badge);
      for (const pin of selected.length ? selected : pins)
        if (pin.xy.length === 2) bounds.extend(ll(pin.xy));
      for (const p of paths) for (const xy of p.line) bounds.extend(ll(xy));
      if (!bounds.isEmpty() && m.getContainer().clientHeight > 90)
        m.fitBounds(bounds, {
          padding:
            directions &&
            m.getContainer().clientHeight > 260 &&
            m.getContainer().clientWidth > 285
              ? {
                  top: 90,
                  bottom: m.getContainer().clientHeight < 450 ? 70 : 98,
                  left: 70,
                  right: m.getContainer().clientWidth > 550 ? 158 : 112,
                }
              : 40,
          maxZoom: 15,
          duration: 0,
        });
    };
    if (!follow) fit.current();
  }, [
    shape,
    directions
      ? pins
          .filter((a) => a.badge)
          .map((a) => a.xy.join())
          .join("|")
      : pinsKey,
    ready,
    style,
    failed,
    follow,
  ]);
  useEffect(() => {
    if (directions && !focus) fit.current();
    if (focus) ref.current?.easeTo({ center: ll(focus), zoom: 14 });
  }, [focus?.join(), ready]);
  useEffect(() => {
    auto.current = true;
  }, [recenter, follow]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    if (!pos) {
      vehicle.current?.remove();
      vehicle.current = null;
      return;
    }
    if (!vehicle.current) {
      const el = document.createElement("div");
      el.className = "vehiclePin";
      el.textContent = "➤";
      vehicle.current = new Marker({ element: el, rotationAlignment: "map" })
        .setLngLat(ll(pos))
        .addTo(m);
    }
    vehicle.current.setLngLat(ll(pos)).setRotation(heading - 90);
    if (follow && auto.current)
      m.easeTo({
        center: ll(pos),
        zoom: 16,
        bearing: heading,
        pitch: tilt ? 48 : 0,
        duration: 650,
      });
  }, [pos, heading, follow, tilt, recenter, ready, style, failed, connected]);
  if (failed && fallback)
    return (
      <>
        {fallback}
        <button
          className="retryVector"
          onClick={() => {
            warn(false);
            fail(false);
          }}
        >
          Retry vector map
        </button>
      </>
    );
  return (
    <div className="geo atlas">
      <div ref={target} className="mapView" aria-label="TripMe vector map" />
      <div className="atlasTools">
        <button
          title="Light or dark map"
          onClick={() => {
            warn(false);
            theme(!dark);
          }}
        >
          {dark ? "☀" : "☾"}
        </button>
        <button
          title="Tilt map"
          onClick={() => {
            pitch(!tilt);
            ref.current?.easeTo({ pitch: tilt ? 0 : 48 });
          }}
        >
          ◩
        </button>
        <button
          title="Fit route"
          onClick={() => {
            auto.current = false;
            fit.current();
          }}
        >
          ⊙
        </button>
        {locate && (
          <button title="My location" onClick={locate}>
            ⌖
          </button>
        )}
        {expand && (
          <button
            title={full ? "Exit fullscreen" : "Fullscreen map"}
            onClick={expand}
          >
            ⛶
          </button>
        )}
      </div>
      {(failed || error) && (
        <button
          className="retryVector"
          onClick={() => {
            warn(false);
            fail(!failed);
          }}
        >
          Map tiles unavailable · {failed ? "Retry" : "Switch map"}
        </button>
      )}
    </div>
  );
}
