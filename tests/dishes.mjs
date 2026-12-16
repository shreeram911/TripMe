import fs from "node:fs";
const dishes = {};
for (const city of process.argv.slice(2)) {
  if (!/^[a-z-]+$/i.test(city)) continue;
  const source =
    "https://maharashtratourism.gov.in/districts/" + city.toLowerCase() + "/";
  try {
    const html = await (
      await fetch(source, { signal: AbortSignal.timeout(18000) })
    ).text();
    const section = html.match(
      /Special foods? of [^<]+<\/h\d>([\s\S]{0,2300}?)<\/ul>/i,
    );
    const items = Array.from(
      (section?.[1] || "").matchAll(/<li>\s*<strong>([^<:]+)/gi),
      (m) => m[1].trim(),
    ).filter((s) => s.length < 48);
    console.log(city, items);
    if (items.length)
      dishes[city.toLowerCase()] = {
        items,
        source,
        at: new Date().toISOString(),
      };
  } catch {
    console.log("Unavailable", city);
  }
}
if (Object.keys(dishes).length)
  fs.writeFileSync("src/dishes.json", JSON.stringify(dishes));
