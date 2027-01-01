// Clean 1920x1080 stills of the 3D world without any interface. BASE picks the server; first argument is the output folder.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const out = process.argv[2] ?? "../pitch/plates";
mkdirSync(out, { recursive: true });
const PLATES = [["sunset", 0], ["lantern", 0.25], ["lights", 0.5], ["travel", 0.75], ["dawn", 1]];
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto((process.env.BASE ?? "http://localhost:4311") + "/", { waitUntil: "load", timeout: 30000 });
  await page.waitForSelector('.stage[data-ready="true"]', { timeout: 20000, state: "attached" });
  await page.addStyleTag({ content: "body > *:not(.stage) { visibility: hidden !important; } body > * * { transition: none !important; } .stage, .stage * { visibility: visible; }" });
  for (const [name, progress] of PLATES) {
    await page.evaluate((p) => window.__wasat.scene.direct({ shot: "film", progress: p }), progress);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log("saved", name);
  }
} finally { await browser.close(); }
