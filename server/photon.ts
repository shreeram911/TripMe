import { point } from "../src/engine.ts";
const memo = new Map<
  string,
  { at: number; rows: { name: string; xy: number[] }[] }
>();
let next = 0;
export async function photon(input: string | number[]) {
  const base = process.env.PHOTON_BASE_URL?.replace(/\/$/, "");
  if (!base) throw Error("Photon unconfigured");
  const query =
    typeof input === "string"
      ? "/api/?" +
        new URLSearchParams({
          q: input,
          limit: "8",
          lat: "20.59",
          lon: "78.96",
          lang: "en",
        })
      : "/reverse/?" +
        new URLSearchParams({
          lon: String(input[0]),
          lat: String(input[1]),
          limit: "1",
          lang: "en",
        });
  const prev = memo.get(query);
  if (prev && Date.now() - prev.at < 600000) return prev.rows;
  const slot = Math.max(Date.now(), next);
  if (slot > Date.now() + 1800) throw Error();
  next = slot + 800;
  await new Promise((r) => setTimeout(r, Math.max(0, slot - Date.now())));
  const r = await fetch(base + query, {
    headers: { "User-Agent": "TripMe local planner/2" },
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw Error();
  const data = await r.json();
  const rows = data.features
    .flatMap((f: any) => {
      const p = f.properties,
        xy = point.safeParse(f.geometry?.coordinates);
      if (!p || !xy.success) return [];
      const name = [
        ...new Set(
          [p.name, p.street, p.city, p.county, p.state, p.country].filter(
            Boolean,
          ),
        ),
      ]
        .join(", ")
        .slice(0, 100);
      return name ? [{ name, xy: xy.data, india: p.countrycode === "IN" }] : [];
    })
    .sort((a: any, b: any) => Number(b.india) - Number(a.india));
  if (memo.size > 200) memo.clear();
  memo.set(query, { at: Date.now(), rows });
  return rows;
}
