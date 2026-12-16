import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const assets = readdirSync("dist", { recursive: true })
  .filter((f) => f.includes(".") && f !== "sw.js")
  .map((f) => "/" + f.replaceAll("\\", "/"));
const v = createHash("sha256");
for (const a of assets) v.update(readFileSync("dist" + a));
writeFileSync(
  "dist/sw.js",
  `const version='tripme-${v.digest("hex").slice(0, 15)}',files=${JSON.stringify(assets)}
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('tripme-')&&k!==version).map(k=>caches.delete(k))))]))
self.onfetch=e=>{let u=new URL(e.request.url);if(e.request.method==='GET'&&u.origin===location.origin&&(files.includes(u.pathname)||u.pathname==='/'))e.respondWith(caches.open(version).then(c=>c.match(u.pathname==='/'?'/index.html':u.pathname)).then(r=>r||fetch(e.request)))}
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()}`,
);
