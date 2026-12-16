import fs from "node:fs";
const data = fs.existsSync("public/directory.json")
  ? JSON.parse(fs.readFileSync("public/directory.json"))
  : [];
async function query(domain, args) {
  await new Promise((r) => setTimeout(r, 2800));
  const r = await fetch(
    "https://en." +
      domain +
      ".org/w/api.php?" +
      new URLSearchParams({ format: "json", ...args }),
    {
      headers: { "User-Agent": "TripMe/3.0 local guide research" },
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
const add = (p) => {
  if (
    !p.name ||
    !p.xy.every(Number.isFinite) ||
    !p.xy[0] ||
    !p.xy[1] ||
    /[{}[\]<>]/.test(p.name)
  )
    return;
  const i = data.findIndex(
    (a) => a.name.toLowerCase() === p.name.toLowerCase() && a.area === p.area,
  );
  const v = { ...p, checked: new Date().toISOString() };
  if (i < 0) data.push(v);
  else data[i] = v;
};
const save = () =>
  fs.writeFileSync("public/directory.json", JSON.stringify(data));
const category = (n) =>
  /falls|waterfall/i.test(n)
    ? "Waterfall"
    : /palace|fort|museum|ruins|monument|tomb|caves|pattadakal|aih[oó]le/i.test(
          n,
        )
      ? "Heritage"
      : /temple|mosque|church|basadi|shrine|monastery|dargah/i.test(n)
        ? "Temple"
        : /lake|hill|garden|park|dam\b|peak|mountain|valley|ghat|beach|wildlife|forest|sanctuary/i.test(
              n,
            )
          ? "Nature"
          : "Sight";
for (const page of process.argv.slice(2)) {
  try {
    const src = (
      await query("wikivoyage", {
        action: "parse",
        page,
        prop: "wikitext",
        redirects: 1,
      })
    ).parse.wikitext["*"];
    for (const [chunk, type] of src.matchAll(
      /\{\{(see|do|buy|eat|sleep|listing|go)\s*\|[\s\S]*?(?=\n\*|\n=|\n\}\}|$)/gi,
    )) {
      const field = (k) =>
        chunk
          .match(new RegExp("\\|\\s*" + k + "\\s*=\\s*([^|\\n}]*)", "i"))?.[1]
          .trim() || "";
      const name = field("name")
        .replace(/^\{\{station$/i, chunk.match(/station\|([^|]+)/i)?.[1] || "")
        .replace(/''/g, "");
      let kind = {
        eat: "Food",
        sleep: "Stay",
        buy: "Market",
        do: "Activity",
        see: category(name),
      }[type.toLowerCase()];
      if (!kind && /airport|station|stand|terminal|junction|depot/i.test(name))
        kind = "Terminal";
      if (!kind) continue;
      add({
        name,
        kind,
        area: page.split("/")[0],
        xy: [parseFloat(field("long")), parseFloat(field("lat"))],
        source: "https://en.wikivoyage.org/wiki/" + encodeURI(page),
        address: field("address").slice(0, 100),
        hours: field("hours").slice(0, 80),
        price: field("price").slice(0, 80),
        date: field("lastedit"),
      });
    }
    save();
    console.log(page, data.length);
  } catch (e) {
    console.log(page, e.message);
    if (e.message === "429") break;
  }
}
