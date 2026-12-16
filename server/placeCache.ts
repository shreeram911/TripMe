import { createClient } from "@supabase/supabase-js";
const cell = ([lon, lat]: number[]) => ({
  lat_cell: Math.round(lat * 100),
  lon_cell: Math.round(lon * 100),
});
export async function placeCache(xy: number[], places?: unknown) {
  const url = process.env.VITE_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || process.env.SHARED_PLACE_CACHE !== "1") return;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const point = cell(xy);
  const table = db.from("place_cells");
  if (places) {
    await table
      .upsert({
        ...point,
        places,
        expires_at: new Date(Date.now() + 3600000).toISOString(),
      })
      .abortSignal(AbortSignal.timeout(1700));
    return;
  }
  const r = await table
    .select("places")
    .match(point)
    .gt("expires_at", new Date().toISOString())
    .abortSignal(AbortSignal.timeout(1700))
    .maybeSingle();
  return Array.isArray(r.data?.places) ? r.data.places : undefined;
}
