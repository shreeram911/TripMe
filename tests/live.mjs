import { preview } from "vite";
const app = await preview({
  preview: { host: "127.0.0.1", port: 4198, strictPort: true },
});
try {
  for (const data of [
    { type: "configuration" },
    { type: "near", xy: [74.522, 15.858] },
    { type: "article", name: "Jamboti" },
    {
      type: "weather",
      xy: [73.83, 15.49],
      date: new Date().toISOString().slice(0, 10),
    },
    {
      type: "route",
      pts: [
        [75.697, 16.18],
        [74.5213889, 15.8580556],
        [73.83, 15.49],
      ],
    },
    { type: "locate", name: "Hubli" },
    { type: "search", name: "Gokak Falls tourism" },
  ]) {
    const r = await fetch("http://127.0.0.1:4198/api/travel", {
      method: "POST",
      body: JSON.stringify(data),
      headers: { "Content-Type": "application/json" },
    });
    console.log(data.type, r.status, (await r.text()).slice(0, 230));
  }
} finally {
  await app.close();
}
