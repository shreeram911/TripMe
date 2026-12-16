import { createServer } from "node:http";
import assert from "node:assert/strict";
import test from "node:test";
import handler, { edit } from "../api/travel.ts";
test("API method, origin, schemas, unavailable providers, fallback, quota", async () => {
  const s = createServer(handler);
  await new Promise<void>((resolve) => s.listen(0, "127.0.0.1", resolve));
  const addr = s.address();
  if (!addr || typeof addr === "string") throw Error();
  const url = "http://127.0.0.1:" + addr.port + "/api/travel";
  const original = global.fetch;
  const send = (body: unknown, site = "same-origin") =>
    original(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", "sec-fetch-site": site },
    });
  try {
    assert.equal((await original(url)).status, 403);
    assert.equal(
      (
        await send(
          {
            type: "route",
            pts: [
              [2, 3],
              [4, 5],
            ],
          },
          "cross-site",
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await send({
          type: "route",
          pts: [
            [400, 3],
            [4, 5],
          ],
        })
      ).status,
      400,
    );
    assert.equal(
      (await send({ type: "fetch", url: "http://localhost" })).status,
      400,
    );
    assert.equal(
      (await send({ type: "assistant", message: "X".repeat(20000) })).status,
      413,
    );
    const payload = {
      type: "route",
      pts: [
        [2, 3],
        [4, 5],
      ],
    };
    assert.equal((await send(payload)).status, 503);
    process.env.OSRM_URL = "https://example.invalid";
    process.env.ORS_KEY = "fixture";
    global.fetch = async (input) => {
      if (String(input).includes("example.invalid"))
        return Response.json({
          routes: [
            {
              geometry: {
                coordinates: [
                  [1, 2],
                  [1, 3],
                ],
              },
              legs: [{ distance: 123, duration: 456 }],
            },
          ],
        });
      return Response.json({
        features: [
          {
            geometry: { coordinates: payload.pts },
            properties: { segments: [{ distance: 500, duration: 600 }] },
          },
        ],
      });
    };
    assert.equal((await (await send(payload)).json()).legs[0].km, 0.5);
    assert(
      !edit.safeParse({
        action: "add",
        stop: "x",
        url: "http://example.invalid",
      }).success,
    );
    process.env.OVERPASS_URL = "https://example.invalid";
    global.fetch = async () =>
      Response.json({
        elements: [
          { tags: { name: "Missing point" } },
          {
            center: { lon: 75, lat: 16 },
            tags: { tourism: "museum", name: "Museum" },
          },
        ],
      });
    const services = await send({ type: "services", xy: [75, 16] });
    assert.deepEqual(await services.json(), [
      { name: "Museum", kind: "museum", xy: [75, 16], hours: "" },
    ]);
    process.env.OPENAI_API_KEY = "fixture";
    global.fetch = async () =>
      Response.json({
        object: "response",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: '{"action":"keep","budget":4000}',
                annotations: [],
              },
            ],
          },
        ],
      });
    assert.equal(
      (
        await (
          await send({ type: "assistant", message: "budget", context: "test" })
        ).json()
      ).budget,
      4000,
    );
    for (let i = 0; i < 41; i++) await send({});
    assert.equal((await send(payload)).status, 429);
  } finally {
    global.fetch = original;
    s.close();
  }
});
