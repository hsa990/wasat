// Usage: node tests/shot.mjs <path> <out.png> [width] [height] [waitMs] ["js to run before the shot"]
// Uses installed Chrome with the real GPU. The server must already be running (BASE, default http://localhost:4310).
import { chromium } from "playwright-core";
const [path = "/", out = "shot.png", w = "1440", h = "900", wait = "3500", js] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, reducedMotion: process.env.REDUCED ? "reduce" : "no-preference" });
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) console.log(m.type(), m.text().slice(0, 400)); });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto((process.env.BASE ?? "http://localhost:4310") + path, { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(+wait);
  if (js) { console.log(JSON.stringify(await page.evaluate(js))); await page.waitForTimeout(2800); }
  await page.screenshot({ path: out });
  console.log("saved", out);
} finally { await browser.close(); }
