import { type Trip } from "./model";
import { journey } from "./journey";
import { road } from "./engine";
import { call } from "./circuit";
import { profileFor } from "./navigation";
import { type Move } from "./holiday";
const bucket = (id: string) => "offline-directions-" + id;
const key = (m: Move) =>
  "/offline/" +
  encodeURIComponent(JSON.stringify([m.from.xy, m.to.xy, profileFor(m.mode)]));
export async function prepared(t: Trip, m: Move) {
  const response = await caches.match(key(m), { cacheName: bucket(t.id) });
  if (response) return road.parse(await response.json());
}
export async function prepare(t: Trip, say: (s: string) => void) {
  if (!navigator.onLine || !navigator.serviceWorker?.controller) throw Error();
  const legs = journey(t).filter(
    (m) => profileFor(m.mode) && m.from.xy.length === 2 && m.to.xy.length === 2,
  );
  const cache = await caches.open(bucket(t.id));
  let count = 0;
  for (const m of legs) {
    say("Preparing " + m.to.name + "…");
    try {
      if (!(await prepared(t, m))) {
        const r = road.parse(
          await call(
            "route",
            {
              pts: [m.from.xy, m.to.xy],
              costing: profileFor(m.mode),
              navigation: true,
            },
            AbortSignal.timeout(18000),
          ),
        );
        if (!r.turns?.length) continue;
        await cache.put(key(m), Response.json(r));
      }
      count++;
    } catch {
      continue;
    }
  }
  return (
    count +
    " of " +
    legs.length +
    " supported legs saved with turns. Keep this browser’s site data."
  );
}
