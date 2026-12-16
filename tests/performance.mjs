import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4173/");
    await page.locator(".search").waitFor();
    await page.locator(".terrain canvas").waitFor();
    const perf = await page.evaluate(() => ({
      paint: performance
        .getEntriesByType("paint")
        .map((e) => [e.name, Math.round(e.startTime)]),
      canvasMountedBy: Math.round(performance.now()),
      width: document.body.scrollWidth,
    }));
    console.log(width, JSON.stringify(perf));
    assert(perf.width <= width);
    for (const hash of [
      "explore",
      "saved",
      "trips",
      "account",
      "connections",
      "help",
      "plan",
      "home",
    ]) {
      await page.goto("http://127.0.0.1:4173/#" + hash);
      await page.locator("main." + hash).waitFor();
      await page.waitForTimeout(160);
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        hash + " overflow at " + width,
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
