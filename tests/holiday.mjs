import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("screens", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4193, strictPort: true },
});
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : "chrome",
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 940 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
const shot = async (name) => {
  if (await page.locator(".leaflet-tile").count())
    await page
      .waitForFunction(
        () =>
          Array.from(document.querySelectorAll(".leaflet-tile")).every(
            (a) => a.complete,
          ),
        null,
        { timeout: 6000 },
      )
      .catch(() => {});
  await page.waitForTimeout(650);
  await page.screenshot({ path: "screens/" + name + ".png" });
  await sharp("screens/" + name + ".png")
    .resize({ width: Math.min(920, page.viewportSize().width) })
    .toFile("screens/" + name + ".jpg");
};
const url = "http://127.0.0.1:4193/";
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
const click = async (name) => button(name).click();
const tab = async (name) =>
  page.locator(".tabbar").getByText(name, { exact: true }).click();
page.setDefaultTimeout(12000);
try {
  await page.route("**/api/travel", async (r) => {
    const a = r.request().postDataJSON();
    if (a.type === "route" || a.type === "near" || a.type === "services")
      return r.fulfill({ status: 503, json: {} });
    await r.continue();
  });
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.route("https://tiles.openfreemap.org/**", (r) => r.abort());
  let roads = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/roads.json")) roads++;
  });
  await page.goto(url + "#plan");
  await page.getByPlaceholder("Where from?").fill("Bagalkot");
  await page.getByPlaceholder("Where to?").fill("Pune");
  await page.locator("input[type=date]").first().fill("2027-01-08");
  await page.locator("input[type=date]").last().fill("2027-01-10");
  await page.locator("input[type=time]").first().fill("05:00");
  await page.getByLabel("Return departure").fill("21:00");
  await click("Continue");
  await click("Bus");
  await page.getByLabel("Fare ₹").fill("2000");
  await page.getByLabel("Fare covers").selectOption({ label: "Group" });
  await page.getByLabel("Fare direction").selectOption({ label: "Round trip" });
  await page.getByLabel("Trip minutes").fill("360");
  await shot("fare3");
  await click("Continue");
  await page.getByLabel("Budget ₹ overall").fill("20000");
  await click("Continue");
  await click("History");
  await click("Continue");
  await click("Generate My Trip");
  await page.getByText("Your local itinerary").waitFor({ timeout: 35000 });
  await page
    .getByText(/Map tiles unavailable/)
    .first()
    .waitFor();
  await shot("pune3");
  await page.getByText("Terminal, hotel & departure buffer").click();
  await page
    .getByLabel("Arrival and departure terminal")
    .selectOption({ label: "Swargate ST Stand" });
  await page.getByText("Terminal, hotel & departure buffer").click();
  await click("Day 2");
  await page.getByLabel("Local travel").selectOption("Taxi");
  await click("Measure local routes");
  await page
    .getByText(/Route unavailable/)
    .first()
    .waitFor();
  await shot("day3");
  if (process.env.TRIPME_LOCAL_DEMO === "1") {
    await page.unroute("**/api/travel");
    await click("Measure local routes");
    await page
      .getByText(/Measured driving legs applied/)
      .waitFor({ timeout: 45000 });
    await shot("measured3");
  }
  await tab("Budget");
  assert.match(await page.locator(".slice").first().innerText(), /2,000/);
  await tab("Discover");
  await page.locator(".cityPhoto").first().waitFor();
  assert.equal(roads, 0);
  await click("Find more places");
  await page
    .getByText(/Saved listings retained/)
    .first()
    .waitFor();
  await shot("sights3");
  await click("Food");
  assert((await page.locator(".cityCard").count()) > 1);
  await click("Stay");
  assert((await page.locator(".cityCard").count()) > 1);
  await shot("stays3");
  await click("Start My Trip");
  await page.getByText("Mark as arrived").waitFor();
  const previewURL = await page
    .locator(".navigator>.navLinks a")
    .nth(1)
    .getAttribute("href");
  assert(previewURL.includes("origin="));
  const link = page.locator(".navigator>.navLinks a").first();
  assert(!(await link.getAttribute("href")).includes("origin="));
  await page
    .context()
    .route("https://www.google.com/maps/**", (r) =>
      r.fulfill({ body: "Maps handoff test" }),
    );
  const pop = page.waitForEvent("popup");
  await link.click();
  const next = await pop;
  await next.close();
  await click("Mark as arrived");
  await click("Complete visit");
  await page.reload();
  await page.getByText("Mark as arrived").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("live3");
  await click("Mark as arrived");
  await click("Start sightseeing");
  await click("Complete visit");
  await page.reload();
  await page.locator(".navigator").waitFor();
  assert.match(await page.locator(".navigator").innerText(), /2 DONE/i);
  await tab("Itinerary");
  await click("Day 3");
  await shot("mobileHoliday3");
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.goto(url + "#regions");
  await page
    .getByRole("combobox", { name: "District", exact: true })
    .selectOption("Bagalkote");
  assert((await page.locator(".cityCard").count()) >= 10);
  await page.setViewportSize({ width: 1280, height: 920 });
  await click("Research nearby places");
  await page
    .getByText(/additional listings around/)
    .first()
    .waitFor();
  await shot("bagalkot3");
  await page
    .getByRole("combobox", { name: "District", exact: true })
    .selectOption("All");
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Heritage");
  await click("Suggest circuit");
  await shot("circuits3");
  await click("Quick getaway");
  await click("Suggest circuit");
  await shot("quick3");
  if (process.env.TRIPME_LOCAL_DEMO === "1") {
    await page
      .getByRole("combobox", { name: "Category", exact: true })
      .selectOption("All");
    await page.getByLabel("Budget ₹").fill("1000");
    await page.getByLabel("Start", { exact: true }).fill("14:00");
    await click("Suggest circuit");
    await click("Check round trip");
    await button("Save trip").waitFor({ timeout: 40000 });
    await shot("checked3");
    await click("Save trip");
    await page.locator(".mapView").waitFor();
    await click("Start My Trip");
    await page.locator(".navigator").waitFor();
    await shot("getaway3");
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS Pune, route outage, navigation handoff, progress, regional screens",
  );
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 900));
  await shot("failure3");
  throw e;
} finally {
  await browser.close();
  await server.close();
}
