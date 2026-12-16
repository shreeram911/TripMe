import fs from "node:fs";
const db = JSON.parse(fs.readFileSync("public/directory.json"));
const rows = db.filter(
  (a) =>
    a.area === process.argv[2] &&
    !["Stay", "Food", "Terminal"].includes(a.kind),
);
for (let i = 0; i < rows.length; i += 20) {
  const list = rows.slice(i, i + 20);
  const res = await fetch(
    "https://en.wikipedia.org/w/api.php?" +
      new URLSearchParams({
        format: "json",
        action: "query",
        prop: "coordinates|description",
        colimit: "50",
        titles: list.map((a) => a.name).join("|"),
        redirects: "1",
      }),
    { headers: { "User-Agent": "TripMe/3.0 (local destination research)" } },
  );
  if (!res.ok) {
    console.log(res.status);
    break;
  }
  const { query } = await res.json();
  for (const a of list) {
    const match = Object.values(query.pages).find(
      (b) =>
        b.title.toLowerCase() === a.name.toLowerCase() &&
        b.coordinates &&
        b.description &&
        Math.hypot(
          b.coordinates[0].lon - a.xy[0],
          b.coordinates[0].lat - a.xy[1],
        ) < 0.002,
    );
    if (match) {
      a.description = match.description;
      a.article =
        "https://en.wikipedia.org/wiki/" + encodeURIComponent(match.title);
      console.log(a.name, a.description);
    }
  }
  fs.writeFileSync("public/directory.json", JSON.stringify(db));
  await new Promise((r) => setTimeout(r, 3400));
}
