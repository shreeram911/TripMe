import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1158, height: 947 } });
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
page.on("response", async (r) => {
  if (r.url().endsWith("/api/travel"))
    console.log(r.request().postDataJSON()?.type, r.status());
});
const shot = async (name) => {
  await page.waitForTimeout(2000);
  let png = await page.screenshot({ path: "screens/" + name + ".png" });
  await sharp(png)
    .resize({ width: Math.min(900, page.viewportSize().width) })
    .toFile("screens/" + name + ".jpg");
};
try {
  await page.goto("http://127.0.0.1:4173/#directions");
  page.on("dialog", (d) => d.accept());
  for (const [i, name] of [
    "Bengaluru",
    "Chitradurga Fort",
    "Sahasralinga",
    "Unkal Lake",
    "Pune",
  ].entries()) {
    if (i > 1)
      await page.getByRole("button", { name: "Add destination" }).click();
    const field = page.locator(".drRow input").nth(i);
    assert.equal(await field.inputValue(), "");
    await field.fill(name);
    await page
      .locator(".drMatches button")
      .filter({ hasText: name })
      .first()
      .click();
  }
  await page.locator(".drSummary").waitFor({ timeout: 90000 });
  await page.waitForTimeout(5000);
  console.log(
    await page.locator(".drSummary").innerText(),
    await page.locator(".drCards strong").allTextContents(),
  );
  await shot("directions");
  assert((await page.locator(".maplibregl-canvas").boundingBox()).height > 600);
  await page.locator(".tripPin.destination").waitFor();
  const old = await page.locator(".drSummary>div>span").first().innerText();
  const add = page.locator(".drCardAdd").first(),
    name = (await add.getAttribute("aria-label")).slice(4);
  await add.click();
  await page.getByText("Confirm stop", { exact: true }).click();
  await page.locator(".drSummary").waitFor();
  console.log("added", name, await page.locator(".drSummary").innerText());
  assert.equal(await page.locator(".drRow").count(), 6);
  await page.getByLabel("Remove " + name, { exact: true }).click();
  await page.locator(".drSummary").waitFor();
  assert.equal(
    await page.locator(".drSummary>div>span").first().innerText(),
    old,
  );
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByLabel("Show directions").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("directions-mobile");
  await page.getByRole("button", { name: "Add destination" }).click();
  await page.getByLabel("Destination 5", { exact: true }).fill("Mumbai");
  await page.locator(".drMatches button").first().click();
  await page.locator(".drSummary").waitFor();
  assert.equal(
    await page.getByLabel("Destination 5", { exact: true }).inputValue(),
    "Mumbai",
  );
  await page.getByLabel("Remove Mumbai", { exact: true }).click();
  await page.locator(".drSummary").waitFor();
  await page.getByRole("button", { name: "Save trip", exact: true }).click();
  await page
    .getByText("Trip tools", { exact: true })
    .waitFor({ timeout: 90000 });
  const saved = await page.evaluate(() => JSON.parse(localStorage.trips)[0]);
  assert.equal(saved.stops.length, 3);
  assert.equal(saved.out.legs.length, 4);
  await page.reload();
  await page.locator(".drSummary").waitFor();
  assert.equal(await page.locator(".drRow").count(), 5);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.locator(".navigator").waitFor();
  console.log(
    "Saved and started",
    saved.q.from,
    saved.stops.map((a) => a.name),
    saved.q.to,
  );
  assert.deepEqual(errors, []);
  console.log("PASS route editor");
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 640));
  await shot("direction-error");
  throw e;
} finally {
  await browser.close();
}
