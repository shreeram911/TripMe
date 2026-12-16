import { km } from "./holiday.ts";
export function decode6(shape: string) {
  let i = 0,
    lat = 0,
    lon = 0;
  const points: number[][] = [];
  function read() {
    let value = 0,
      shift = 0;
    while (true) {
      if (i >= shape.length || shift > 30) throw Error("Malformed shape");
      const n = shape.charCodeAt(i++) - 63;
      if (n < 0 || n > 63) throw Error("Invalid shape");
      value += (n & 31) * 2 ** shift;
      if (n < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
      shift += 5;
    }
  }
  while (i < shape.length) {
    lat += read();
    lon += read();
    if (Math.abs(lat) > 90e6 || Math.abs(lon) > 180e6)
      throw Error("Invalid point");
    points.push([lon / 1e6, lat / 1e6]);
  }
  if (points.length < 2) throw Error("Empty route");
  return points;
}
export const profileFor = (mode: string) =>
  (
    ({
      Motorcycle: "motorcycle",
      Scooter: "motor_scooter",
      Walk: "pedestrian",
      Bicycle: "bicycle",
      Bus: "",
      Train: "",
      Flight: "",
      Metro: "",
      "Local bus": "",
    }) as Record<string, string>
  )[mode] ?? "auto";
export const bearing = (a: number[], b: number[]) =>
  ((Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) *
    180) /
    Math.PI +
    360) %
  360;
export function distances(line: number[][]) {
  const d = [0];
  for (let i = 1; i < line.length; i++)
    d.push(d[i - 1] + km(line[i - 1], line[i]));
  return d;
}
export function snap(line: number[][], d: number[], xy: number[], last = 0) {
  let index = 0,
    offset = Infinity,
    along = 0,
    point = line[0];
  const k = Math.cos((xy[1] * Math.PI) / 180);
  for (let i = 1; i < line.length; i++) {
    if (d[i] < last - 0.06) continue;
    const a = line[i - 1],
      b = line[i],
      x = (b[0] - a[0]) * k,
      y = b[1] - a[1],
      u = Math.min(
        1,
        Math.max(
          0,
          ((xy[0] - a[0]) * k * x + (xy[1] - a[1]) * y) / (x * x + y * y || 1),
        ),
      );
    const v = [a[0] + u * (b[0] - a[0]), a[1] + u * y],
      error = km(xy, v);
    if (error < offset) {
      index = i;
      offset = error;
      point = v;
      along = d[i - 1] + u * (d[i] - d[i - 1]);
    }
    if (offset < 0.015 && d[i] > along + 0.25) break;
  }
  return { index, point, offset, along };
}
export function deviation(
  offset: number,
  accuracy: number,
  count: number,
  last: number,
  now: number,
) {
  const misses = offset > Math.max(0.065, accuracy * 0.002) ? count + 1 : 0;
  return { misses, reroute: misses >= 3 && now - last > 25000 };
}
export const validFix = (accuracy: number, stamp: number, now = Date.now()) =>
  accuracy >= 0 && accuracy <= 60 && Math.abs(now - stamp) < 20000;
