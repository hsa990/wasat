// Usage: node tests/poster/build.mjs   Draws the first frame of the home page's film again into components/scene/poster-*.webp.
// Run it after any change to the scene, its light or the first camera in shots.ts. The site does not need to be running.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { rolldown } from "rolldown";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const ENTRY = at("./entry.ts");
/** The window each picture is framed for, how much more is drawn above and below, and the size of the file. */
const SIZES = { wide: { w: 2160, h: 900, bleed: 112.5, out: [2880, 1500], limit: 150 }, tall: { w: 1446, h: 2200, bleed: 0, out: [1446, 2200], limit: 110 }, narrow: { w: 390, h: 844, bleed: 48, out: [780, 1880], limit: 110 }, "narrow-3x": { w: 390, h: 844, bleed: 48, out: [1170, 2820], limit: 160 } };
const code = `
import { motion, scene } from "@/components/scene/bus";
import { createWorld } from "@/components/scene/world";
window.draw = async ({ w, h, bleed, out }) => {
  motion.setPaused(true); scene.direct({ shot: "film", progress: 0, feelings: [], target: null });
  const host = document.createElement("div"); host.style.cssText = "position:fixed;top:0;left:0;width:" + w + "px;height:" + (h + bleed * 2) + "px"; document.body.append(host);
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
  const world = await createWorld(host, canvas, gl, { bleed, scale: (out[0] / w) * 1.2, onReady() {}, onLost() {}, onRestored() {}, onTooSlow() {} }, () => false);
  const small = document.createElement("canvas"); small.width = out[0]; small.height = out[1];
  const c = small.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(canvas, 0, 0, out[0], out[1]); world.dispose(); host.remove();
  return Array.from({ length: 12 }, (_, i) => small.toDataURL("image/webp", 0.9 - i * 0.04));
};`;
const bundle = await rolldown({
  input: ENTRY, resolve: { alias: { "@": at("../..") } }, logLevel: "warn",
  plugins: [{ name: "entry", resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? { code, moduleType: "js" } : null) }],
});
const { output } = await bundle.generate({ format: "iife", minify: false });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const [name, size] of Object.entries(SIZES)) {
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.out[0] / size.w });
    page.on("console", (m) => console.log(m.text().slice(0, 1500))); page.on("pageerror", (e) => console.log("pageerror", e.message));
    await page.setContent("<body style='margin:0'></body>"); await page.addScriptTag({ content: output[0].code });
    const files = (await page.evaluate((s) => window.draw(s), size)).map((u) => Buffer.from(u.split(",")[1], "base64"));
    const best = files.find((f) => f.length <= size.limit * 1024) ?? files.at(-1);
    writeFileSync(at(`../../components/scene/poster-${name}.webp`), best); console.log(name, `${Math.round(best.length / 1024)} KB, quality ${(0.9 - files.indexOf(best) * 0.04).toFixed(2)}`);
    await page.close();
  }
} finally { await browser.close(); }
