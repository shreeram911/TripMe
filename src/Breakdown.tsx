import { type Trip, hours, time, money } from "./model";
import { plan, transit } from "./engine";
import { useState } from "react";
import { prepare } from "./offline";
const calculate = (t: Trip) => plan(t.q, t.r, t.out, t.stops);
export default function Breakdown({
  t,
  saved,
  after,
  accept,
  cancel,
}: {
  t: Trip;
  saved?: boolean;
  after?: Trip;
  accept?: () => void;
  cancel?: () => void;
}) {
  const [status, say] = useState(""),
    [busy, wait] = useState(false);
  const p = calculate(t),
    n = after ? calculate(after) : p,
    q = t.q,
    unit = q.mode === "EV" ? " kWh" : " L",
    vehicle = !transit(q) && !["Walk", "Bicycle"].includes(q.mode);
  const row = (label: string, a: string, b?: string) => (
    <div className="drMetric">
      <span>{label}</span>
      <b>
        {a}
        {after && b && <> → {b}</>}
      </b>
    </div>
  );
  const energy = (v: number) => (vehicle ? v.toFixed(2) + unit : "N/A");
  return (
    <section className="drBreak">
      {after ? (
        <>
          <b>
            Review stop ·{" "}
            {
              after.stops.find((a) => !t.stops.some((b) => a.name === b.name))
                ?.name
            }
          </b>
          <p>{after.stops.map((v) => v.name).join(" → ")}</p>
        </>
      ) : (
        <>
          <b>
            {q.from} → {q.to}
          </b>
          <p>
            {time(p.events[0].at)} IST · {q.people + q.children} travellers
          </p>
        </>
      )}
      {row("Distance", p.km.toFixed(1) + " km", n.km.toFixed(1) + " km")}
      {row("Travel", hours(p.drive), hours(n.drive))}
      {row("Visits", hours(p.sight), hours(n.sight))}
      {row("Breaks", hours(p.rest), hours(n.rest))}
      {row("Overall", hours(p.elapsed), hours(n.elapsed))}
      {row(
        after ? "Added by stop" : "Detour included",
        (n.km - p.km + (after ? 0 : p.extra)).toFixed(1) +
          " km · " +
          hours(after ? n.drive - p.drive : p.extraDrive),
      )}
      {row("Arrival", time(p.arrival), time(n.arrival))}
      {q.back && row("Home", time(p.now), time(n.now))}
      {row("Energy", energy(p.energy), energy(n.energy))}
      {row("Estimate", money(p.total), money(n.total))}
      {row(
        "Per person",
        money(p.total / (q.people + q.children)),
        money(n.total / (q.people + q.children)),
      )}
      {row("Budget left", money(q.budget - p.total), money(q.budget - n.total))}
      <details open>
        <summary>Budget breakdown</summary>
        {Object.entries(n.costs).map(([k, v]) => {
          const value = (x: number) =>
            x
              ? money(x)
              : (!vehicle && ["Energy", "Parking", "Tolls"].includes(k)) ||
                  (k === "Rooms" && !n.nights) ||
                  (k === "Tickets" && !transit(q))
                ? "N/A"
                : ["Visits", "Tolls", "Parking", "Activities"].includes(k)
                  ? q.confirmedFree?.includes(k)
                    ? "Confirmed free"
                    : "Unknown"
                  : money(0);
          return (
            <div key={k}>
              {row(
                k === "Visits" ? "Entry fees" : k,
                value(p.costs[k as keyof typeof p.costs] ?? 0),
                value(v),
              )}
              {v > 0 && (
                <meter
                  aria-label={k + " share of estimate"}
                  max={n.total}
                  value={v}
                />
              )}
            </div>
          );
        })}
        <p>
          Estimates use trip allowances. Unknown charges are excluded. Reserve
          included once.
        </p>
      </details>
      {n.warnings.map((v, i) => (
        <p key={i}>{v}</p>
      ))}
      {after ? (
        <div className="drLinks">
          <button onClick={cancel}>Cancel</button>
          <button className="drGo" onClick={accept}>
            Confirm stop
          </button>
        </div>
      ) : (
        <>
          <details>
            <summary>Route details · IST</summary>
            {p.events.map((e, i) => (
              <p key={i}>
                {time(e.at)} · {e.label} {e.minutes ? hours(e.minutes) : ""}
              </p>
            ))}
            <p>
              {t.out.source} · {t.out.at}
            </p>
          </details>
          <button
            className="drLeg"
            disabled={busy || !saved}
            onClick={async () => {
              wait(true);
              try {
                say(await prepare(t, say));
              } catch {
                say(
                  "Could not prepare directions. Check connectivity and device storage.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            {saved
              ? "Prepare for Offline Travel"
              : "Save trip first to prepare offline"}
          </button>
          <p role="status">{status}</p>
          <p>
            Saved route, stops, expenses and GPS progress work on this device
            after saving. Offline turns require downloaded legs. No offline map
            tiles or rerouting.
          </p>
        </>
      )}
    </section>
  );
}
