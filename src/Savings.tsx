import { useMemo, useState } from "react";
import { savings } from "./goals";
import { totals } from "./decisions";
import { type Trip, money, time } from "./model";
export default function Savings({
  t,
  goal,
  apply,
  cancel,
  assistant = false,
}: {
  t: Trip;
  goal: number;
  apply: (v: Trip) => void;
  cancel: () => void;
  assistant?: boolean;
}) {
  const choices = useMemo(() => savings(t, goal), [t, goal]);
  const [index, pick] = useState(0);
  const p = totals(t);
  const best = choices[index] || choices[0];
  if (!best)
    return (
      <div className="impact">
        {goal >= p.total
          ? "Already within your target."
          : "No lower estimate available. Review fares or fixed costs."}
        <button onClick={cancel}>Cancel</button>
      </div>
    );
  const v = best.trip,
    next = totals(v);
  return (
    <section className="impact savings">
      <small>TARGET · {money(goal)}</small>
      <div className="chips">
        {choices.map(({ label, trip }, i) => (
          <button
            key={label}
            aria-pressed={best.trip === trip}
            onClick={() => pick(i)}
          >
            {label}
            <strong>{money(totals(trip).total)}</strong>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <h3>Save {money(p.total - next.total)}</h3>
        {(
          [
            ["Estimate", money(p.total), money(next.total)],
            ["Return", t.q.back, v.q.back],
            ["Nights", p.nights, next.nights],
            ["Rooms / night", money(t.q.room), money(v.q.room)],
            ["Meals / person / day", money(t.q.food), money(v.q.food)],
            [
              "Route",
              [...t.stops, ...(t.r.returnStops || [])]
                .map((a) => a.name)
                .join(", ") || "Direct",
              [...v.stops, ...(v.r.returnStops || [])]
                .map((a) => a.name)
                .join(", ") || "Direct",
            ],
          ] as const
        ).map(
          ([label, a, b]) =>
            a !== b && (
              <div key={label} className="metric">
                <span>{label}</span>
                <b>
                  <del>{a}</del> → {b}
                </b>
              </div>
            ),
        )}
        {v.q.back !== t.q.back && (
          <p>Home by {time(next.now)}. Check bookings before changing dates.</p>
        )}
        <p>
          {next.total > t.q.budget
            ? money(next.total - t.q.budget) + " over budget"
            : money(t.q.budget - next.total) + " left in budget"}
          . {next.total > goal ? "Still above target. " : ""}Room and meal
          amounts are spending targets.
        </p>
        {next.warnings
          .filter((s) => /too early|Outside opening|exceeds your/.test(s))
          .map((s) => (
            <p key={s}>{s}</p>
          ))}
      </div>
      <div className="chips">
        <button className="primary" onClick={() => apply(v)}>
          {assistant ? "Apply changes" : "Apply savings"}
        </button>
        <button onClick={cancel}>Cancel</button>
      </div>
    </section>
  );
}
