import { chromium } from "playwright";
import { preview } from "vite";
import sharp from "sharp";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4193, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 600 ? 980 : 844 },
    });
    page.on("pageerror", (e) => console.log(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 150));
    });
    await page.goto("http://127.0.0.1:4193/");
    await page.waitForTimeout(3500);
    console.log(
      width,
      await page.evaluate(() => [
        document.body.scrollWidth,
        document.querySelector("canvas")?.width,
        performance.getEntriesByType("paint").map((p) => p.startTime),
      ]),
    );
    await page.screenshot({ path: "screens/home" + width + ".png" });
    await sharp("screens/home" + width + ".png")
      .resize(width > 600 ? 930 : 370)
      .toFile("screens/home" + width + ".jpg");
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
