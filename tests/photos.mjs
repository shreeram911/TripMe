import fs from "node:fs";
import sharp from "sharp";
const request = async (url) => {
  await new Promise((r) => setTimeout(r, 700));
  const res = await fetch(url, {
    headers: { "User-Agent": "TripMe/2.0 (local preview; travel research)" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error(String(res.status));
  return res;
};
let db = {};
for (const name of [
  "Belgaum Fort",
  "Kamal Basadi",
  "Gokak Falls",
  "Ranganathittu Bird Sanctuary",
  "Nisargadhama",
  "Chitradurga Fort",
  "Abbey Falls",
  "Mahadeva Temple, Tambdi Surla",
  "Srirangapatna Fort",
  "Channapatna",
  "Jamboti",
]) {
  try {
    const wiki = await (
      await request(
        "https://en.wikipedia.org/api/rest_v1/page/summary/" +
          encodeURIComponent(name.replaceAll(" ", "_")),
      )
    ).json();
    const parts = new URL(wiki.originalimage.source).pathname.split("/");
    const file = decodeURIComponent(
      parts[parts.includes("thumb") ? parts.length - 2 : parts.length - 1],
    );
    const u =
      "https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=640&titles=File:" +
      encodeURIComponent(file);
    const ii = Object.values((await (await request(u)).json()).query.pages)[0]
      .imageinfo[0];
    const meta = ii.extmetadata,
      license = meta.LicenseShortName.value,
      author = meta.Artist.value.replace(/<[^>]+>/g, "").trim();
    if (
      !/^(CC BY(-SA)? [1-4]\.0|CC0|Public domain)$/i.test(license) ||
      author.length > 180
    )
      throw Error(license);
    let img = await request(ii.thumburl);
    const path = "photo-" + Object.keys(db).length + ".webp";
    await sharp(Buffer.from(await img.arrayBuffer()))
      .resize(640)
      .webp()
      .toFile("public/" + path);
    db[name] = {
      path,
      license,
      author,
      source: ii.descriptionurl,
      terms: meta.LicenseUrl?.value || ii.descriptionurl,
      at: new Date().toISOString(),
    };
    fs.writeFileSync("public/photos.json", JSON.stringify(db, null, 2));
    console.log(name, license);
  } catch (e) {
    console.log(name, e.message);
  }
}
