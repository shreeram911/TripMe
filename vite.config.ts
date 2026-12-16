import { defineConfig, loadEnv, type ViteDevServer } from "vite";
import localAI from "./server/localAI.ts";
import handler from "./api/travel.ts";
function setup(s: Pick<ViteDevServer, "middlewares">) {
  if (process.env.TRIPME_LOCAL_DEMO === "1") {
    process.env.PHOTON_BASE_URL ||= "https://photon.komoot.io";
    process.env.VALHALLA_BASE_URL ||= "https://valhalla1.openstreetmap.de";
    process.env.OVERPASS_BASE_URL ||=
      "https://overpass.private.coffee/api/interpreter";
    process.env.OSRM_URL ||= "https://router.project-osrm.org";
    process.env.WEATHER_URL ||= "https://api.open-meteo.com/v1/forecast";
    process.env.ROUTE_CACHE = "1";
  }
  s.middlewares.use("/api/local-ai", localAI);
  s.middlewares.use("/api/travel", handler);
}
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [
      { name: "travel", configureServer: setup, configurePreviewServer: setup },
    ],
  };
});
