import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("screens", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4191, strictPort: true },
});
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 980 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => console.log(e.stack) || errors.push(e.message));
  const click = async (name) =>
    page.getByText(name, { exact: true }).first().click();
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    if (await page.locator(".mapView").count())
      await page
        .waitForFunction(
          () =>
            [...document.querySelectorAll(".leaflet-tile")].every(
              (v) => v.complete,
            ),
          null,
          { timeout: 6000 },
        )
        .catch(() => {});
    await page.waitForTimeout(550);
    await page.screenshot({ path: "screens/" + name + ".png" });
    await sharp("screens/" + name + ".png")
      .resize({ width: Math.min(page.viewportSize().width, 1000) })
      .toFile("screens/" + name + ".jpg");
  };
  await page.goto("http://127.0.0.1:4191");

  await page.waitForSelector(".landing");
  await page.waitForTimeout(2600);
  await page.getByLabel("Pause journey").click();
  await page.getByLabel("Play journey").click();
  await shot("desktop2");
  console.log("canvas", await page.locator("canvas").count());
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile2");
  await click("Bagalkot → Goa");
  await click("Plan My Trip");
  await page.locator("input[type=date]").first().fill("2026-12-16");
  await page.locator("input[type=date]").last().fill("2026-12-31");
  await click("Continue");
  await shot("vehicles");
  await click("Motorcycle");
  await click("Car");
  await click("Continue");
  await page.getByLabel("Adults").fill("4");
  await page.getByLabel("Budget ₹ overall").fill("70000");
  await click("Continue");
  await click("History");
  await click("Continue");
  await shot("review");
  await click("Generate My Trip");
  await page.waitForSelector(".mapView", { timeout: 80000 });
  console.log(
    "stats",
    await page.evaluate(() => {
      const t = JSON.parse(localStorage.trips)[0];
      return [
        t.q,
        t.stops.map((a) => a.name),
        t.r.options.map((a) => a.name),
        t.r.weather,
      ];
    }),
  );
  page.on("response", (r) => {
    if (r.url().includes("tile.openstreetmap") && r.status() !== 200)
      console.log("map response", r.status());
  });
  page.on("requestfailed", (r) => {
    if (
      r.url().includes("tile.openstreetmap") &&
      !r.failure().errorText.includes("ABORTED")
    )
      console.log("tile", r.failure().errorText);
  });
  await page.waitForTimeout(1800);
  await shot("phoneMap");
  const tab = async (n) =>
    page.locator(".tabbar").getByText(n, { exact: true }).click();
  const tool = async (n) => {
    await page.getByLabel("More tools").click();
    await page.locator(".more").getByText(n, { exact: true }).click();
  };
  await tab("Discover");
  await shot("discover");
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.waitForTimeout(1500);
  await page.getByTitle("Fullscreen map").click();
  await page.getByTitle("Exit fullscreen").click();
  await page.waitForTimeout(1500);
  await shot("workspace");
  const pane = await page
    .locator(".maplibregl-canvas, .leaflet-map-pane")
    .elementHandle();
  await page.locator('[title="Belgaum Fort"]').click();
  await page.locator(".info .placePic").waitFor();
  await shot("fort");
  assert(await pane.evaluate((el) => el.isConnected));
  await click("All stops");
  await page
    .locator(".scroll")
    .getByRole("button", { name: "Return", exact: true })
    .click();
  await page.locator(".placeButton").filter({ hasText: "Jamboti" }).click();
  await click("Add to trip");
  await page.locator(".placeButton").filter({ hasText: "Jamboti" }).click();
  await click("Remove");
  await page
    .locator(".scroll")
    .getByRole("button", { name: "Outbound", exact: true })
    .click();
  const card = async (name) =>
    page.locator(".placeButton").filter({ hasText: name }).click();
  await card("Jamboti");
  await page.waitForSelector(".impact");
  await shot("details");
  await click("Add to trip");
  await tab("Overview");
  await shot("overview");
  const totals = await page.locator(".insights").innerText();
  console.log("computed", totals);
  assert(totals.includes("61,606"));
  await click("Compare routes");
  await shot("comparison");
  await page.getByLabel("Close comparison").click();
  await tab("Itinerary");
  await shot("itinerary");
  await page.locator("input[type=time]").fill("06:30");
  await tab("Budget");
  await page.locator("button.slice").filter({ hasText: "Meals" }).click();
  assert.equal(
    await page.locator(".donut text").first().textContent(),
    "Meals",
  );
  await click("Optimise My Budget");
  await page.locator(".impact").scrollIntoViewIfNeeded();
  await shot("budget");
  await click("Cancel");
  await page.locator(".scroll").evaluate((el) => (el.scrollTop = 0));
  await shot("budgetSummary");
  for (const width of [1024, 768, 430, 360]) {
    await page.setViewportSize({ width, height: width > 500 ? 960 : 800 });
    await tab("Overview");
    await shot("layout" + width);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await tab("Discover");
  await card("Jamboti");
  await click("Remove");
  await tab("AI Assistant");
  await page.locator("[name=prompt]").fill("reduce");
  await click("Preview changes");
  await page.getByRole("button", { name: /Return earlier/ }).click();
  await shot("mobileSavings");
  await click("Cancel");
  await page.locator("[name=prompt]").fill("Reduce budget by 2000");
  await click("Preview changes");
  await click("Apply changes");
  await tool("Packing");
  await page.locator(".scroll [type=checkbox]").first().check();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await tool("Packing");
  assert(await page.locator(".scroll [type=checkbox]").first().isChecked());
  await tab("Budget");
  for (let [k, v] of Object.entries({
    title: "Meal",
    paid: "Me",
    amount: "250",
  }))
    await page.locator("[name=" + k + "]").fill(v);
  await click("Add expense");
  await page.reload();
  await tab("Budget");
  await page.getByText(/Meal · Me/).waitFor();
  console.log(
    "mobile width",
    await page.evaluate(() => document.body.scrollWidth),
  );
  await page.getByPlaceholder("Me, Ravi").fill("Me, Ravi, Sam, Mira");
  await page.getByText(/Ravi pays Me/).waitFor();
  await click("Save split settings");
  await tool("Journal");
  await page.locator("input[type=file]").setInputFiles("public/192.png");
  await page.getByAltText("Memory 1").waitFor();
  await page.reload();
  await tool("Journal");
  await page.getByAltText("Memory 1").waitFor();
  await click("Delete photo");
  await page.getByAltText("Memory 1").waitFor({ state: "detached" });
  await tool("Export");
  const download = page.waitForEvent("download");
  await click("Calendar");
  assert.equal((await download).suggestedFilename(), "TripMe.ics");
  await page.context().setOffline(false);
  await page.evaluate(async () => {
    const roads = await fetch("/roads.json").then((r) => r.json());
    const saved = JSON.parse(localStorage.trips);
    const base = roads["75.697,16.18;77.5946,12.9716"],
      home = roads["77.5946,12.9716;75.697,16.18"];
    const t = {
      ...saved[0],
      id: crypto.randomUUID(),
      q: {
        ...saved[0].q,
        time: "07:00",
        returnTime: "07:00",
        date: "2026-12-15",
        to: "Bengaluru",
        budget: 19991,
        room: 1800,
        food: 400,
      },
      r: {
        options: [],
        base,
        home,
        weather: "Forecast unavailable",
        warnings: [],
      },
      stops: [],
      out: base,
      history: [],
      expenses: [],
    };
    localStorage.trips = JSON.stringify([t, ...saved]);
    location.hash = "trips";
  });
  await page.reload();
  await page.locator(".savedJourney").first().waitFor();
  await shot("trips21");
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.locator(".savedJourney a").first().click();
  await tab("AI Assistant");
  await click("Reduce trip by ₹2,000");
  await click("Apply changes");
  await tab("Overview");
  await page
    .getByText("Find savings", { exact: true })
    .filter({ visible: true })
    .click();
  await page.getByRole("button", { name: /Return earlier/ }).click();
  console.log("Savings", await page.locator(".savings").innerText());
  await shot("assistant21");
  assert.match(await page.locator(".savings").innerText(), /66,467/);
  await click("Cancel");
  await page.locator("[name=prompt]").fill("reduce");
  await click("Preview changes");
  await page.getByRole("button", { name: /Return earlier/ }).click();
  await click("Apply changes");
  const revised = await page.evaluate(
    () => JSON.parse(localStorage.trips)[0].q,
  );
  assert.equal(revised.budget, 19991);
  assert.equal(revised.back, "2026-12-18");
  assert.equal(revised.room, 1686);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
  await server.close();
}
