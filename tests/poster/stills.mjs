// Usage: node tests/poster/stills.mjs [film-wide|film-tall|film-narrow|wide|narrow]   Draws the pictures in public/stills that stand in where the 3D cannot run.
// Run it after any change to the scene, then give the folder a new number in components/scene/stills.ts. The site does not need to be running.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { rolldown } from "rolldown";

const at = (p) => fileURLToPath(new URL(p, import.meta.url)), ENTRY = at("./entry.ts"), only = process.argv[2];
/** As in scene.module.css: the size drawn, the free part of it, and the size of the file. */
const FILM = {
  "film-wide": { w: 2160, h: 1125, bleed: 112.5, out: [2880, 1500], q: 0.8, play: [1760, 917], pq: 0.74 }, "film-tall": { w: 1446, h: 2200, bleed: 0, out: [1800, 2739], q: 0.78, play: [1200, 1826], pq: 0.72 },
  "film-narrow": { w: 390, h: 940, bleed: 48, out: [1170, 2820], q: 0.8, play: [800, 1928], pq: 0.72 },
};
const APP = {
  wide: { w: 3200, h: 1600, part: { l: 345, t: 260, w: 1310, h: 1080 }, whole: { l: 640, t: 260, w: 1920, h: 1080 }, out: [3200, 1600], q: 0.82 },
  narrow: { w: 800, h: 1200, part: { l: 205, t: 250, w: 390, h: 300 }, whole: { l: 205, t: 178, w: 390, h: 844 }, out: [2000, 3000], q: 0.8 },
};
const code = `
import { motion, scene } from "@/components/scene/bus";
import { createWorld } from "@/components/scene/world";
import { FOLDER, FRAMES, SHARP, SHOTS, WHOLE } from "@/components/scene/stills";
window.meta = { FOLDER, FRAMES, SHARP, SHOTS };
const open = async (s, region) => {
  const host = document.createElement("div"); host.style.cssText = "position:fixed;top:0;left:0;width:" + s.w + "px;height:" + s.h + "px"; document.body.append(host);
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
  const world = await createWorld(host, canvas, gl, { bleed: s.bleed, region, scale: (s.out[0] / s.w) * 1.2, onReady() {}, onLost() {}, onRestored() {}, onTooSlow() {} }, () => false);
  const pen = ([w, h], q) => { const small = document.createElement("canvas"); small.width = w; small.height = h; const c = small.getContext("2d"); c.imageSmoothingQuality = "high"; return () => { c.drawImage(canvas, 0, 0, w, h); return small.toDataURL("image/webp", q); }; };
  const sharp = pen(s.out, s.q), play = s.play && pen(s.play, s.pq);
  return { grab: () => (play ? [sharp(), play()] : sharp()), close: () => { world.dispose(); host.remove(); } };
};
const frames = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
window.film = async (s, from, to) => {
  motion.setPaused(false); scene.direct({ shot: "film", progress: (from / (FRAMES - 1)) * 1.25, feelings: [], target: null }); const o = await open(s); await frames(200); const out = [];
  for (let i = from; i < to; i++) { scene.direct({ progress: (i / (FRAMES - 1)) * 1.25 }); await frames(i === from ? 90 : 34); out.push(o.grab()); }
  o.close(); return out;
};
window.app = async (s, names) => {
  motion.setPaused(true); const out = {};
  for (const whole of [false, true]) {
    const mine = names.filter(([n]) => WHOLE.has(n.split("-")[0]) === whole); if (!mine.length) continue;
    scene.direct({ shot: "threshold", clock: "child", feelings: [], target: null, progress: 0 }); const o = await open(s, whole ? s.whole : s.part);
    for (const [name, sky] of mine) {
      const [shot, more] = name.split("-"); scene.newEvening("child");
      scene.direct({ shot: "threshold", target: null }); scene.newEvening("child");
      if (sky !== "dusk") scene.direct({ shot: sky === "dawn" ? "reply" : "support", target: null });
      scene.direct({ shot, clock: "child", beat: shot === "story" ? +more : 0, target: shot !== "story" && more ? more : null, progress: 0 });
      await new Promise((r) => setTimeout(r, 450)); await frames(3); out[name + "-" + sky] = o.grab();
    }
    o.close();
  }
  return out;
};`;
const bundle = await rolldown({
  input: ENTRY, resolve: { alias: { "@": at("../..") } }, logLevel: "warn",
  plugins: [{ name: "entry", resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? { code, moduleType: "js" } : null) }],
});
const { output } = await bundle.generate({ format: "iife", minify: false });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const save = (folder, name, url) => { const f = Buffer.from(url.split(",")[1], "base64"); writeFileSync(at(`../../public${folder}/${name}.webp`), f); return f.length; };
try {
  for (const [name, size] of Object.entries({ ...FILM, ...APP })) {
    if (only && only !== name) continue;
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.out[0] / size.w }); page.on("pageerror", (e) => console.log("pageerror", e.message));
    await page.setContent("<body style='margin:0'></body>"); await page.addScriptTag({ content: output[0].code });
    const { FOLDER, FRAMES, SHARP, SHOTS } = await page.evaluate(() => window.meta); mkdirSync(at(`../../public${FOLDER}/${name}`), { recursive: true }); let bytes = 0, n = 0;
    if (size.part) for (const [f, url] of Object.entries(await page.evaluate(([s, l]) => window.app(s, l), [size, Object.entries(SHOTS).flatMap(([k, v]) => v.map((x) => [k, x]))]))) { bytes += save(`${FOLDER}/${name}`, f, url); n++; }
    else {
      mkdirSync(at(`../../public${FOLDER}/${name}${SHARP}`), { recursive: true }); /* A few at a time: all of them at once would not fit in one message from the page. */
      for (let from = 0; from < FRAMES; from += 13) for (const [sharp, play] of await page.evaluate(([s, a, b]) => window.film(s, a, b), [size, from, Math.min(FRAMES, from + 13)])) { bytes += save(`${FOLDER}/${name}${SHARP}`, n, sharp) + save(`${FOLDER}/${name}`, n++, play); }
    }
    console.log(name, n, "pictures,", Math.round(bytes / 1024), "KB"); await page.close();
  }
} finally { await browser.close(); }
