import fs from "node:fs";
const districts = {
  Bagalkote:
    "Badami cave temples|Aihole|Pattadakal|Kudalasangama|Banashankari Amma Temple|Mahakuta group of temples|Lakkundi, Bagalkot|Mudhol|Jamkhandi|Almatti Dam|Badami|Ravana Phadi|Durga temple, Aihole",
  Ballari: "Bellary Fort|Sanduru",
  Belagavi: "Belgaum Fort|Gokak Falls|Kittur",
  "Bengaluru Rural": "Devanahalli Fort|Shivagange",
  "Bengaluru South": "Ramanagara|Channapatna|Savandurga|Mekedatu",
  "Bengaluru Urban":
    "Bangalore Palace|Lalbagh|Cubbon Park|Bannerghatta National Park",
  Bidar: "Bidar Fort|Mahmud Gawan Madrasa",
  Chamarajanagar: "Bandipur National Park|Biligiriranga Hills",
  Chikkaballapura: "Nandi Hills, India|Bhoga Nandeeshwara Temple",
  Chikkamagaluru: "Mullayyana Giri|Baba Budangiri|Kudremukh",
  Chitradurga: "Chitradurga Fort|Chandravalli",
  "Dakshina Kannada": "Panambur Beach|Kudroli Gokarnath Temple|Dharmasthala",
  Davanagere: "Channagiri|Harihar, Karnataka|Harihareshwara Temple",
  Dharwad: "Unkal Lake|Chandramouleshwara Temple, Unkal|Dharwad",
  Gadag: "Lakkundi|Dambal|Trikuteshwara Temple",
  Hassan: "Hoysaleswara Temple|Chennakeshava Temple, Belur|Shravanabelagola",
  Haveri: "Siddhesvara Temple, Haveri|Ranebennur Blackbuck Sanctuary|Haveri",
  Kalaburagi: "Gulbarga Fort|Khwaja Bande Nawaz|Kalaburagi",
  Kodagu: "Abbey Falls|Talakaveri|Madikeri Fort|Nisargadhama",
  Kolar: "Kolaramma|Antara Gange|Kotilingeshwara",
  Koppal: "Anegundi|Mahadeva Temple, Itagi|Koppal",
  Mandya: "Ranganathittu Bird Sanctuary|Brindavan Gardens|Srirangapatna",
  Mysuru: "Mysore Palace|Mysore Zoo|Chamundi Hills",
  Raichur: "Raichur Fort|Maski|Raichur",
  Shivamogga: "Jog Falls|Agumbe|Keladi|Sakrebailu Elephant Camp",
  Tumakuru: "Madhugiri|Siddara Betta|Devarayanadurga",
  Udupi: "Malpe Beach|Kaup, Karnataka|Udupi Sri Krishna Matha",
  "Uttara Kannada":
    "Gokarna, Karnataka|Murdeshwar|Dandeli|Yana, India|Unchalli Falls",
  Vijayapura: "Gol Gumbaz|Ibrahim Rauza|Bara Kaman",
  Vijayanagara: "Hampi|Virupaksha Temple, Hampi|Tungabhadra Dam",
  Yadgir: "Yadgir Fort|Shahapur, Karnataka|Yadgir",
};
const all = Object.entries(districts)
  .flatMap(([area, s]) => s.split("|").map((name) => ({ area, name })))
  .filter((p) => !["Almatti Dam", "Lakkundi, Bagalkot"].includes(p.name));
const db = [];
for (let i = 0; i < all.length; i += 20) {
  const batch = all.slice(i, i + 20);
  await new Promise((r) => setTimeout(r, 2200));
  const res = await fetch(
    "https://en.wikipedia.org/w/api.php?" +
      new URLSearchParams({
        format: "json",
        action: "query",
        titles: batch.map((a) => a.name).join("|"),
        prop: "coordinates|description",
        redirects: "1",
        colimit: "50",
      }),
    { headers: { "User-Agent": "TripMe/3.0 (directory build)" } },
  );
  if (!res.ok) {
    console.log(res.status, res.headers.get("retry-after"));
    break;
  }
  const { query } = await res.json();
  for (const { area, name } of batch) {
    let title = name;
    for (const r of [...(query.normalized || []), ...(query.redirects || [])])
      if (r.from === title) title = r.to;
    const item = Object.values(query.pages).find((a) => a.title === title);
    const p = item?.coordinates?.[0];
    if (!p || p.lon < 74 || p.lon > 79 || p.lat < 11.4 || p.lat > 18.6) {
      console.log("Missing", name);
      continue;
    }
    let s = title + " " + item.description;
    let kind = /waterfall|falls/i.test(s)
      ? "Waterfall"
      : /beach|coastal|sea shore/i.test(s)
        ? "Coast"
        : /wildlife|sanctuary|national park|zoo/i.test(s)
          ? "Wildlife"
          : /temple|shrine|pilgrimage|mosque/i.test(s)
            ? "Temple"
            : /hill|peak|mountain|garden|lake|forest|ghat|dam\b/i.test(s)
              ? "Nature"
              : /histor|heritage|ruins|fort|palace|tomb|archaeolog|gumbaz/i.test(
                    s,
                  )
                ? "Heritage"
                : "Town";
    db.push({
      area,
      name,
      kind,
      xy: [p.lon, p.lat],
      source: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title),
      checked: new Date().toISOString(),
    });
  }
}
console.log(
  db.length,
  Object.keys(districts).filter((n) => !db.some((v) => v.area === n)),
);
if (new Set(db.map((p) => p.area)).size === 31)
  fs.writeFileSync("public/regions.json", JSON.stringify(db));
else fs.writeFileSync("regions.log", JSON.stringify(db));
