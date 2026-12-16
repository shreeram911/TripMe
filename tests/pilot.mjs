import { chromium } from "playwright";
import { initial } from "../src/engine.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
const url = "http://127.0.0.1:4173/";
const start = [73.856, 18.52],
  goal = [73.895, 18.53];
const run = async (data) => {
  const r = await fetch(url + "api/travel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw Error(data.type + " " + r.status);
  return r.json();
};
const out = await run({
  type: "route",
  pts: [start, goal],
  navigation: true,
  costing: "auto",
});
assert(out.turns.length > 1);
const trip = {
  id: crypto.randomUUID(),
  q: {
    ...initial,
    from: "Pune centre",
    to: "East Pune",
    date: "2027-02-01",
    night: false,
  },
  out,
  r: { base: out, options: [], warnings: [], weather: "" },
  stops: [],
  history: [],
  expenses: [],
  packing: [],
  done: [],
  journal: "",
};
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 860 },
  permissions: ["geolocation"],
  geolocation: { longitude: start[0], latitude: start[1], accuracy: 8 },
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
let tiles = 0;
page.on("response", (r) => {
  if (r.url().includes("openfreemap") && r.ok() && r.url().includes("/planet/"))
    tiles++;
});
page.setDefaultTimeout(30000);
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const shot = async (n) => {
  await page.waitForTimeout(1600);
  await page.screenshot({ path: "screens/" + n + ".png" });
};
await page.route("**/api/travel", async (r) => {
  const a = r.request().postDataJSON();
  if (a.type === "services")
    return r.fulfill({
      json: [
        {
          xy: [73.865, 18.522],
          name: "Test museum · fixture",
          kind: "museum",
          hours: "24/7",
        },
      ],
    });
  await r.continue();
});
try {
  await page.goto(url + "#plan");
  await page.getByPlaceholder("Where from?").fill("Bagalkot");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("datalist option")].some(
      (el) => el.value.includes("Bagalkot") && el.value.includes("India"),
    ),
  );
  console.log("Photon autocomplete PASS");
  await page.evaluate(
    (t) => localStorage.setItem("trips", JSON.stringify([t])),
    trip,
  );
  await page.goto(url + "#" + trip.id);
  await page.reload();
  page.on("dialog", (d) => d.accept());
  await click("Start");
  await page.locator(".pilotBar").getByText(/ETA/).waitFor();

  await page.locator(".immersive .maplibregl-canvas").waitFor();
  await page.waitForTimeout(5200);
  console.log(
    "Valhalla",
    out.source,
    out.line.length,
    out.turns.length,
    "tiles",
    tiles,
    "simulated GPS",
    await page.locator(".pilotTop").innerText(),
  );
  await shot("pilot");
  await context.setGeolocation({
    longitude: out.line[8][0],
    latitude: out.line[8][1],
    accuracy: 6,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("pilot-mobile");
  assert(tiles > 0);
  await page.waitForTimeout(17000);
  const reroute = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/travel") &&
      r.request().postDataJSON().navigation === true,
  );
  for (const latitude of [18.515, 18.5151, 18.5152]) {
    await context.setGeolocation({ longitude: 73.851, latitude, accuracy: 8 });
    await page.waitForTimeout(700);
  }
  const updated = await (await reroute).json();
  assert(updated.turns.length > 1);
  await page.locator(".pilotBar").getByText(/ETA/).waitFor();
  console.log(
    "Deviation PASS",
    updated.source,
    updated.turns.length,
    "maneuvers",
  );
  await shot("reroute");
  await page.locator(".immersive").getByTitle("Light or dark map").click();
  await page.waitForTimeout(4500);
  await shot("dark-navigation");
  await click("Stops & nearby");
  await page.getByLabel("Group cost ₹").fill("100");
  await click("Preview detour");
  await page.getByText("Confirm addition", { exact: true }).waitFor();
  await shot("proposal");
  await click("Confirm addition");
  await page
    .locator(".navigator h2")
    .getByText(/Test museum/)
    .waitFor();
  const data = await page.evaluate(() => JSON.parse(localStorage.trips)[0]);
  assert(
    data.stops.length === 1 &&
      data.out.legs.length === 2 &&
      data.q.fees === 100,
  );
  await context.setGeolocation({
    longitude: 73.865,
    latitude: 18.522,
    accuracy: 8,
  });
  await page.getByText("Near destination", { exact: true }).waitFor();
  await click("Confirm arrival");
  await page.getByLabel("Stop expense").fill("55");
  await click("Record expense");
  await click("Complete visit");
  await page.reload();
  await click("Resume");
  await page.locator(".navigator h2").getByText("East Pune").waitFor();
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.trips)[0].expenses[0].amount,
    ),
    55,
  );
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await click("Resume");
  await page.locator(".navigator h2").getByText("East Pune").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS simulated GPS, real routing, fixture POI preview and add, arrival, expense, progression, offline PWA reload",
  );
} finally {
  await browser.close();
}
