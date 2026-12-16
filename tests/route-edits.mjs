import { chromium } from "playwright";
import { plan } from "../src/engine.ts";
import { journey } from "../src/journey.ts";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const ctx = await browser.newContext({
  permissions: ["geolocation"],
  geolocation: { longitude: 75, latitude: 16, accuracy: 4 },
});
const p = await ctx.newPage();
p.on("dialog", (d) => d.accept());
p.on("pageerror", (e) => console.log(e.message));
p.setDefaultTimeout(13000);
let fail = false;
const fixture = (i) => ({
  name: "Fixture" + i,
  xy: [75 + "ABCDZ".indexOf(i) * 0.1, 16],
  kind: "museum",
});
const route = (pts) => ({
  line: pts.flatMap((a, i) =>
    i ? [[(pts[i - 1][0] + a[0]) / 2, 16], a] : [a],
  ),
  legs: pts.slice(1).map(() => ({ km: 15, min: 20 })),
  source: "Fixture",
  at: "test",
  turns: [{ at: 1, text: "Fixture instruction", street: "Test", seconds: 45 }],
});
await p.route("**/api/travel", (r) => {
  const a = r.request().postDataJSON();
  if (fail || a.type === "research") return r.fulfill({ status: 503 });
  if (a.type === "photon") return r.fulfill({ json: [fixture(a.name.at(-1))] });
  if (a.type === "route") return r.fulfill({ json: route(a.pts) });
  if (a.type === "services") return r.fulfill({ json: [fixture("C")] });
  return r.fulfill({ json: [] });
});
const btn = (n) =>
  p.getByRole("button", { name: n, exact: true }).first().click();
const saved = () => p.evaluate(() => JSON.parse(localStorage.trips)[0]);
async function checkBudget(view) {
  const panel = p.locator(".drBreak details[open]").first();
  await panel.waitFor();
  for (const dark of [false, true]) {
    const contrast = await panel.evaluate((el, dark) => {
      document.body.classList.toggle("dark", dark);
      const luminance = (color) =>
        color
          .match(/\d+/g)
          .slice(0, 3)
          .map((v) => Number(v) / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const bg = luminance(getComputedStyle(el).backgroundColor);
      return Math.min(
        ...Array.from(
          el.querySelectorAll("summary,span,b,p"),
          (node) =>
            (bg + 0.05) / (luminance(getComputedStyle(node).color) + 0.05),
        ),
      );
    }, dark);
    assert(contrast >= 4.5, view + " budget contrast " + contrast);
    console.log(view, dark ? "dark" : "light", contrast.toFixed(2));
  }
  if (process.env.TRIPME_CAPTURE)
    await panel.screenshot({ path: "screens/budget-" + view + ".png" });
  await p.evaluate(() => document.body.classList.remove("dark"));
}
const calc = (t) => plan(t.q, t.r, t.out, t.stops);
try {
  await p.goto("http://127.0.0.1:4173/#directions");
  for (const [i, n] of [..."ABDZ"].entries()) {
    if (i > 1) await btn("Add destination");
    await p
      .locator(".drRow input")
      .nth(i)
      .fill("Fixture" + n);
    await p
      .locator(".drMatches button")
      .filter({ hasText: "Fixture" + n })
      .click();
  }
  await btn("Save trip");
  await btn("Trip AI");
  await btn("Trip AI · Research & rank");
  await p.getByText(/Cited research unavailable/).waitFor();
  await btn("← Directions");
  const a = await saved();
  await btn("Add FixtureC");
  await checkBudget("preview");
  await btn("Confirm stop");
  await p.waitForFunction(
    () => JSON.parse(localStorage.trips)[0].stops.length === 3,
  );
  const b = await saved();
  assert.equal(b.stops.map((v) => v.name.at(-1)).join(""), "BCD");
  assert(calc(b).total > calc(a).total && calc(b).drive > calc(a).drive);
  await btn("Remove FixtureD");
  await p.waitForFunction(
    () => JSON.parse(localStorage.trips)[0].stops.length === 2,
  );
  const c = await saved();
  assert(!journey(c).some((m) => m.to.name === "FixtureD"));
  console.log(
    "C",
    ...[a, b, c].map((v) => [
      v.stops.map((s) => s.name),
      calc(v).km,
      calc(v).drive,
      calc(v).total,
    ]),
  );
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await btn("Details");
  await checkBudget("details");
  await btn("Prepare for Offline Travel");
  await p.getByText(/3 of 3 supported legs/).waitFor();
  await ctx.setOffline(true);
  await p.reload();
  await ctx.setGeolocation({ longitude: 75, latitude: 16, accuracy: 1500 });
  await btn("Start");
  await p
    .locator(".pilotTop")
    .getByText(/Approximate location/)
    .waitFor();
  await p.getByText(/Planned route only/).waitFor();
  assert.equal(await p.locator(".pilotMap .vehiclePin").count(), 0);
  assert.equal(
    await p
      .locator(".pilotTop")
      .getByText(/Fixture instruction/)
      .count(),
    0,
  );
  await btn("Retry GPS");
  await p
    .locator(".pilotTop")
    .getByText(/Approximate location/)
    .waitFor();
  await ctx.setGeolocation({ longitude: 75, latitude: 16, accuracy: 6 });
  console.log("Coarse GPS preview and retry passed");
  await p
    .locator(".pilotTop")
    .getByText(/Fixture instruction/)
    .waitFor();
  console.log("G offline prepared leg restored");
  await ctx.setOffline(false);
  fail = true;
  await p.goto("http://127.0.0.1:4173/#directions");
  await p.getByLabel("Origin", { exact: true }).fill("UnknownFixture");
  await p.getByText(/Location search unavailable/).waitFor();
  for (const [i, n] of ["Hampi", "Bagalkot"].entries()) {
    await p.locator(".drRow input").nth(i).fill(n);
    await p.locator(".drMatches button").first().click();
  }
  await p.getByText(/Route unavailable/).waitFor();
  assert.equal(await p.locator(".drSummary").count(), 0);
  await p.goto("http://127.0.0.1:4173/#" + c.id);
  await p.getByText(/Live places unavailable/).waitFor();
  console.log("I failures handled");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-500));
  throw e;
} finally {
  await browser.close();
}
