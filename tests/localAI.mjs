import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const app = await preview({
  preview: { host: "127.0.0.1", port: 4196, strictPort: true },
});
const original = globalThis.fetch;
const fake = "sk-" + "test".repeat(8);
let status = 401;
globalThis.fetch = async (url, opts) => {
  if (String(url) !== "https://api.openai.com/v1/responses")
    return original(url, opts);
  assert.equal(opts.headers.Authorization, "Bearer " + fake);
  assert(!opts.body.includes(fake));
  return Response.json(
    status === 200
      ? {
          model: "test",
          output: [
            {
              type: "message",
              content: [
                { type: "output_text", text: "Simulated travel answer" },
              ],
            },
          ],
        }
      : { error: { code: "insufficient_quota" } },
    { status },
  );
};
const browser = await chromium.launch({
  channel: process.env.CI ? undefined : "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5500);
  await page.goto("http://127.0.0.1:4196/#connections");
  const input = page.getByLabel("OpenAI API key");
  for (const [code, re] of [
    [401, /rejected this key/],
    [429, /insufficient API quota/],
    [200, /Simulated travel answer/],
  ]) {
    status = code;
    await input.fill(fake);
    await page.getByRole("button", { name: "Connect & test" }).click();
    await page.getByText(re).waitFor();
    assert(
      !(await page.evaluate(
        (k) =>
          JSON.stringify(localStorage).includes(k) ||
          document.body.innerText.includes(k),
        fake,
      )),
    );
  }
  await page.getByText("OpenAI", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Disconnect" }).click();
  await input.waitFor();
  await page.getByText("Local tools", { exact: true }).waitFor();
  console.log(
    "PASS mock 401, quota, response, provider activation and disconnect",
  );
  await page.goto("http://127.0.0.1:4173/#connections");
  await input.waitFor();
  await page.screenshot({ path: "screens/connectAI.png" });
  console.log("PASS active server setup screen");
} finally {
  await browser.close();
  globalThis.fetch = original;
  await app.close();
}
