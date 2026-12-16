import { chromium } from "playwright";
import { plan } from "../src/engine.ts";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const ctx = await browser.newContext({
  viewport: { width: 1190, height: 945 },
});
let p = await ctx.newPage();
const url = "http://127.0.0.1:4173/";
const shot = async (n) => {
  await p.waitForTimeout(1900);
  await p.screenshot({ path: "screens/" + n + ".jpg", quality: 88 });
};
const click = (n) => p.getByText(n, { exact: true }).first().click();
const saved = () => p.evaluate(() => JSON.parse(localStorage.trips)[0]);
const report = async () => {
  const t = await saved(),
    a = plan(t.q, t.r, t.out, t.stops);
  console.log(
    t.id,
    t.q.from,
    t.q.to,
    t.q.mode,
    t.stops.map((a) => a.name),
    t.out.source,
    t.out.line.length,
    a.km,
    a.drive,
    a.energy,
    a.total,
    await p.locator(".drCards strong").allTextContents(),
  );
  return a;
};
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultTimeout(18000);
try {
  await p.goto(url + "#directions");
  assert.equal(await p.getByLabel("Origin", { exact: true }).inputValue(), "");
  await p.goto(url + "#plan");
  await p.getByPlaceholder("Where from?").fill("Bagalkot");
  await p.getByPlaceholder("Where to?").fill("Hampi");
  await p.locator("input[type=date]").first().fill("2027-02-10");
  for (let i = 0; i < 4; i++) await click("Continue");
  await click("Generate My Trip");
  await p.locator(".drSummary").waitFor({ timeout: 100000 });
  await p.waitForTimeout(4600);
  const t = await saved();
  assert.equal(t.q.from, "Bagalkot");
  assert.equal(t.q.to, "Hampi");
  assert.equal(t.q.mode, "Car");
  assert(t.out.line.length > 10);
  assert(
    !/Pune|Vetal Hill|Sahasralinga/.test(
      await p.locator(".drSheet").innerText(),
    ),
  );
  const a = await report();
  await shot("unified");
  await click("Details");
  await shot("breakdown");
  await click("Hide details");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("unified-mobile");
  await p.getByLabel("Resize planning panel").click();
  await shot("expanded-mobile");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByLabel("Hide directions").click();
  await shot("map-mobile");
  await p.getByLabel("Show directions").click();
  await p.setViewportSize({ width: 1190, height: 945 });
  await p.locator(".drRow input").last().fill("Bengaluru");
  await p.locator(".drMatches button").first().click();
  await p.waitForFunction(
    () => JSON.parse(localStorage.trips)[0].q.to === "Bengaluru",
  );
  const b = await report();
  assert(
    b.drive !== a.drive &&
      b.km !== a.km &&
      a.energy !== b.energy &&
      b.total !== a.total,
  );
  await shot("changed");
  await p.close();
  p = await ctx.newPage();
  await p.goto(url + "#" + t.id);
  await p.locator(".drSummary").waitFor();
  assert.equal(
    await p.locator(".drRow input").last().inputValue(),
    "Bengaluru",
  );
  await click("Trip AI");
  await shot("assistant");
  console.log("A B D H passed");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-600));
  await shot("failed");
  throw e;
} finally {
  await browser.close();
}
