import { plan } from "./engine";
import { type Trip, money } from "./model";
export default function JourneyPreview({ trip: t }: { trip: Trip }) {
  const { q, out } = t;
  let p;
  try {
    p = plan(q, t.r, out, t.stops);
  } catch {
    return (
      <b>
        {q.from} → {q.to} · Check saved settings
      </b>
    );
  }
  const sample = out.line.filter(
    (_, i) =>
      i % Math.max(1, Math.floor(out.line.length / 160)) === 0 ||
      i === out.line.length - 1,
  );
  const xs = sample.map((a) => a[0]),
    ys = sample.map((a) => a[1]);
  const x = (Math.max(...xs) + Math.min(...xs)) / 2,
    y = (Math.max(...ys) + Math.min(...ys)) / 2;
  const ratio = Math.cos((y * Math.PI) / 180),
    scale = Math.min(
      140 / ((Math.max(...xs) - Math.min(...xs)) * ratio || 0.001),
      86 / (Math.max(...ys) - Math.min(...ys) || 0.001),
    );
  const points = sample.map(([lon, lat]) => [
    84 + (lon - x) * scale * ratio,
    56 - (lat - y) * scale,
  ]);
  const n = t.stops.length + (t.r.returnStops?.length || 0);
  const date = (s: string) =>
    new Date(s).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 168 112">
        <polyline
          points={points.join(" ")}
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="3"
          fill="none"
        />
        {[points[0], points.at(-1)!].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="6"
            fill={i ? "#f4a339" : "currentColor"}
            stroke="white"
            strokeWidth="2"
          />
        ))}
      </svg>
      <span>
        <small>
          {date(q.date)}
          {q.back ? " – " + date(q.back) : ""}
        </small>
        <strong>
          {q.from} → {q.to}
        </strong>
        <span>
          {q.mode} · {p.days} {p.days === 1 ? "day" : "days"} ·{" "}
          {n ? n + (n === 1 ? " visit" : " visits") : "Direct"}
        </span>
      </span>
      <span className="tripPrice">
        <b>{money(p.total)}</b>
        <span>
          {money(Math.abs(q.budget - p.total))}{" "}
          {q.budget < p.total ? "over" : "left"}
        </span>
      </span>
    </>
  );
}
