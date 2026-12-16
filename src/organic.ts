export function organicRoute(
  from: number[],
  to: number[],
  name: string,
  mode: string,
) {
  const point = (xy: number[]) => {
    if (xy.length !== 2 || !(Math.abs(xy[0]) <= 180 && Math.abs(xy[1]) <= 90))
      throw Error("Missing coordinates");
    return xy[1] + "," + xy[0];
  };
  const profile =
    mode === "Walk" ? "pedestrian" : mode === "Bicycle" ? "bicycle" : "vehicle";
  return (
    "om://route?sll=" +
    point(from) +
    "&saddr=GPS&dll=" +
    point(to) +
    "&daddr=" +
    encodeURIComponent(name) +
    "&type=" +
    profile
  );
}
export function androidBridge() {
  return (
    window as Window & {
      Capacitor?: {
        Plugins?: {
          OrganicRoute?: { open: (opts: { route: string }) => Promise<void> };
        };
      };
    }
  ).Capacitor?.Plugins?.OrganicRoute;
}
