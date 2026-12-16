import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs";
fs.mkdirSync("screens", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4197, strictPort: true },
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
const url = "http://127.0.0.1:4197/";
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
  await page.goto(url + "#plan");
  await page.getByPlaceholder("Where from?").fill("Bagalkot");
  await page.getByPlaceholder("Where to?").fill("Pune");
  await page.locator("input[type=date]").first().fill("2027-01-08");
  await page.getByLabel("Trip type").selectOption("Destination holiday");
  await page.route("**/roads.json", (r) => r.fulfill({ json: {} }));
  await click("Continue");
  await click("Car");
  await click("Continue");
  await click("Continue");
  await click("Continue");
  await page.getByLabel("Days at destination").fill("3");
  await click("Generate My Trip");
  await page.getByLabel("Minutes each way").fill("420");
  await page.getByLabel("Vehicle cost").fill("1800");
  await shot("outage4");
  await click("Plan with my estimates");
  await page.getByText("Your local itinerary").waitFor();
  await click("Day 3");
  await shot("oneway4");
  await tab("Discover");
  await click("Stay");
  const card = page.locator(".cityCard").first();
  await card.getByText("Enter a room quote").click();
  await card.getByLabel("₹ per room").fill("950");
  await card.getByLabel("Guests per room").fill("1");
  await card.getByText("Save quote").click();
  await card.getByText(/2 room\(s\)/).waitFor();
  await card.getByText("Enter a room quote").click();
  await card.getByRole("button", { name: /stay/i }).first().click();
  await shot("quote4");
  await click("Lowest rooms + transport first");
  await button("Restore suggested order").waitFor();
  await click("Start My Trip");
  await click("Mark as arrived");
  await click("Complete visit");
  await click("Mark as arrived");
  await click("Complete visit");
  await click("Skip this stop");
  if (!(await button("Replace skipped sights & recalculate").isVisible()))
    await click("Skip this stop");
  await click("Replace skipped sights & recalculate");
  await page.getByText("Your local itinerary").waitFor();
  await click("Start My Trip");
  await page.reload();
  await page.locator(".navigator").waitFor();
  assert.match(await page.locator(".navigator").innerText(), /2 DONE/i);
  await page.goto(url + "#regions");
  await page
    .getByRole("combobox", { name: "District", exact: true })
    .selectOption("Bagalkote");
  await page
    .getByLabel("Ask about a region")
    .fill("Three hours this evening by motorcycle in Bagalkot within ₹1,000");
  await click("Discover");
  assert.equal(await page.getByLabel("Vehicle").inputValue(), "Motorcycle");
  assert.equal(
    await page.getByLabel("Start", { exact: true }).inputValue(),
    "17:00",
  );
  await click("Suggest circuit");
  await shot("regional4");
  assert.deepEqual(errors, []);
  console.log("PASS outage, one-way, room quotes, regional query");
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 1100));
  await shot("fail4");
  throw e;
} finally {
  await browser.close();
  await server.close();
}
