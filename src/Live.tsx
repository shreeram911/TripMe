import { type Trip, money, hours, time, mapLink } from "./model";
import { type Move, km, sight } from "./holiday";
import {
  directions,
  view,
  journey,
  outstanding,
  type Progress,
} from "./journey";
import { plan } from "./engine";
import { Credit, gallery } from "./Guide";
export function Links({ m, save }: { m: Move; save?: () => void }) {
  return (
    <div className="navLinks">
      {m.mode === "Flight" && (
        <small>
          Maps shows ground connections only. Confirm your flight with the
          carrier.
        </small>
      )}
      <a
        href={directions(m, true)}
        target="_blank"
        rel="noreferrer"
        onClick={save}
      >
        Navigate from my location ↗
      </a>
      <a href={directions(m)} target="_blank" rel="noreferrer" onClick={save}>
        Open in Google Maps ↗
      </a>
      <a href={view(m.to)} target="_blank" rel="noreferrer">
        View destination ↗
      </a>
    </div>
  );
}
export function Live({
  t,
  progress: p,
  save,
  change,
  replan,
  write,
}: {
  t: Trip;
  progress: Progress;
  save: (p: Progress) => void;
  change: () => void;
  replan: (names: string[]) => void;
  write: (t: Trip) => void;
}) {
  const moves = journey(t),
    pending = outstanding(moves, p),
    [scheduled, next] = pending;
  const index = moves.indexOf(scheduled);
  const skipped = index > 0 && p.skipped.includes(moves[index - 1].id);
  const m = skipped
    ? {
        ...scheduled,
        from:
          moves
            .slice(0, index)
            .reverse()
            .find((a) => p.done.includes(a.id))?.to || moves[0].from,
        distance: undefined,
      }
    : scheduled;
  const spent = t.expenses.reduce((s, a) => s + a.amount, 0);
  if (!m)
    return (
      <section>
        <h3>Journey complete</h3>
        <p>
          {p.done.length} completed · {p.skipped.length} skipped
        </p>
        <button onClick={() => save({ ...p, active: false })}>
          Back to planning
        </button>
      </section>
    );
  const fuel = plan(t.q, t.r, t.out, t.stops).events.find(
    (a) => /Refuel|Charge/.test(a.label) && a.at >= m.at,
  );
  const reached = p.arrived === m.id;
  const finish = (skip: boolean) => {
    save({
      ...p,
      arrived: undefined,
      started: undefined,
      ...(skip
        ? { skipped: [...p.skipped, m.id] }
        : { done: [...p.done, m.id] }),
    });
  };
  const photo = gallery[m.to.name];
  return (
    <div className="navigator">
      <small>
        DAY {m.day} · {m.label} · {p.done.length} DONE
      </small>
      <h2>{m.to.name}</h2>
      <p>
        {reached ? "Arrived" : m.from.name + " → " + m.to.name} ·{" "}
        {skipped ? "Time needs recalculation" : hours(m.minutes)} {m.mode}{" "}
        {m.id.startsWith("city-") && !m.provider ? " · estimated" : ""}{" "}
        {m.distance !== undefined ? " · " + m.distance.toFixed(1) + " km" : ""}
      </p>
      {photo && (
        <>
          <img className="cityPhoto" alt={m.to.name} src={"/" + photo.path} />
          <Credit name={m.to.name} />
        </>
      )}
      <p>
        {m.visit ? "Plan " + hours(m.visit) + " here. " : ""}
        {m.to.price
          ? "Guide price (unverified) · " + m.to.price
          : "Entry costs unconfirmed."}{" "}
        {m.to.hours}
      </p>
      <strong>Next · {next?.to.name || "End of journey"}</strong>
      <details>
        <summary>Visit progress · {pending.length} remaining</summary>
        {moves.map((a) => (
          <p key={a.id}>
            {p.done.includes(a.id)
              ? "✓ Completed"
              : p.skipped.includes(a.id)
                ? "Skipped"
                : m.id === a.id
                  ? "Now"
                  : "Upcoming"}{" "}
            · {a.to.name}
          </p>
        ))}
      </details>
      {!reached && <Links m={m} save={() => save(p)} />}
      {p.started && reached && <p>Visit started {time(p.started)}</p>}
      <div className="chips">
        {!reached ? (
          <button
            className="primary"
            onClick={() => save({ ...p, arrived: m.id })}
          >
            Mark as arrived
          </button>
        ) : (
          <>
            {m.visit > 0 && !p.started && (
              <button onClick={() => save({ ...p, started: Date.now() })}>
                Start sightseeing
              </button>
            )}
            <button className="primary" onClick={() => finish(false)}>
              Complete visit
            </button>
          </>
        )}
        <button onClick={() => finish(true)}>Skip this stop</button>
        <button onClick={change}>Change destination</button>
        {reached && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(
                new FormData(e.currentTarget).get("amount"),
              );
              if (amount > 0 && Number.isFinite(amount)) {
                write({
                  ...t,
                  expenses: [
                    ...t.expenses,
                    {
                      title: m.to.name,
                      amount,
                      paid: t.group?.names[0] || "Me",
                    },
                  ],
                });
                e.currentTarget.reset();
              }
            }}
          >
            <input
              required
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              aria-label="Stop expense"
              placeholder="₹ spent here"
            />
            <button>Record expense</button>
          </form>
        )}
      </div>
      <p>
        Location is optional and only checked with this page visible. Maps may
        show a preview. Use controls while stopped.
      </p>
      <div className="chips">
        {["food", "fuel"].map((k) => (
          <a
            key={k}
            href={mapLink(k + " near " + m.to.name)}
            target="_blank"
            rel="noreferrer"
          >
            Nearby {k} ↗
          </a>
        ))}
      </div>
      <div className="impact">
        {fuel && (
          <p>
            {fuel.label} · {time(fuel.at)}
          </p>
        )}
        {money(spent)} spent · {money(t.q.budget - spent)} remaining
        {["Food", "Stay"].map((k) => (
          <p key={k}>
            {k} ·{" "}
            {pending.find(
              (a) =>
                a.to.kind === k ||
                (k === "Food" && /Lunch|Snack|Dinner|Breakfast/.test(a.label)),
            )?.to.name || "Unconfirmed"}
          </p>
        ))}
        {moves.some(
          (v) =>
            v.id.startsWith("city-") && sight(v.to) && p.skipped.includes(v.id),
        ) && (
          <button
            onClick={() =>
              replan(
                moves
                  .filter(
                    (v) =>
                      v.id.startsWith("city-") &&
                      sight(v.to) &&
                      p.skipped.includes(v.id),
                  )
                  .map((v) => v.to.name),
              )
            }
          >
            Replace skipped sights & recalculate
          </button>
        )}
        <button onClick={change}>Edit remaining stops</button>
        <button onClick={() => save({ ...p, active: false })}>
          Pause journey
        </button>
      </div>
      <details>
        <summary>All legs · {pending.length} remaining</summary>
        {moves.map((v) => (
          <div key={v.id}>
            <b>
              {p.done.includes(v.id)
                ? "✓ "
                : p.skipped.includes(v.id)
                  ? "Skipped · "
                  : ""}
              {v.from.name} → {v.to.name}
            </b>
            <Links m={v} save={() => save(p)} />
          </div>
        ))}
      </details>
    </div>
  );
}
