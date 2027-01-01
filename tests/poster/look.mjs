// Usage: node tests/poster/look.mjs <folder> [w=1440] [h=900] [shot,shot,...]   Still pictures of the 3D world alone, straight from the source.
// With DOORS=1 it draws the three pictures on the home page's doors instead, into components/home/doors.
// A shot is film:<progress> or a name from bus.ts, with an optional target and beat: "parent@mum", "story#2". No build and no server are needed.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { rolldown } from "rolldown";
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), ENTRY = at("./look-entry.ts");
const [out, w = "1440", h = "900", list = "film:0,film:0.25,film:0.5,film:0.7,film:1"] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const code = `
import { motion, scene, spots, lanternAt } from "@/components/scene/bus";
import { FEELINGS } from "@/lib/feelings";
import { createWorld } from "@/components/scene/world";
window.start = async (w, h, pose) => {
  motion.setPaused(false); const host = document.createElement("div"); host.style.cssText = "position:fixed;top:0;left:0;width:" + w + "px;height:" + h + "px"; document.body.append(host);
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  scene.direct({ shot: "film", progress: 0, feelings: [], target: null });
  window.world = await createWorld(host, canvas, gl, { pose, onReady() {}, onLost() {}, onRestored() {}, onTooSlow() {} }, () => false); window.canvas = canvas;
};
window.shoot = async (s) => {
  const [name, p] = s.split(":"), m = /^([a-zA-Z]+)(?:@(\\w+))?(?:#(\\d))?$/.exec(name); if (m[1] !== "film") scene.newEvening("child");
  /* The feelings stand in two columns beside the lantern, as the page lays them out. */
  const ring = name === "feelings" || s === "film:0", gap = Math.min(innerWidth * 0.155, 230), R0 = Math.min(42, innerWidth * 0.085);
  spots.show = ring ? 1 : 0; spots.read = ring ? (id) => { const i = FEELINGS.findIndex((x) => x.id === id), side = i < 4 ? 1 : -1, row = i % 4, mid = innerHeight * 0.5; return { x: lanternAt.x + side * (gap + 24 * (1 - Math.abs(row - 1.5) / 1.5)), y: mid + (row - 1.5) * innerHeight * 0.17, r: R0 }; } : null;
  const f = ["feelings", "write", "review", "travel", "waiting", "reply", "held", "parent"].includes(m[1]) ? ["happy", "missing"] : [];
  scene.cut(); scene.direct({ shot: m[1], progress: p ? +p : 0, target: m[2] ?? null, beat: +(m[3] ?? 0), feelings: window.ids ?? f, clock: "child" });
  await new Promise((r) => setTimeout(r, 1700)); return canvas.toDataURL("image/jpeg", 0.9);
};`;
const R = Math.PI / 180, P = (t, yaw, pitch, fov, w, h) => ({ t, yaw: yaw * R, pitch: pitch * R, fov, w, h });
const DOORS = { child: [P([0.42, 0.98, 1.4], 8, 5, 28, 0.95, 0.72), "film:0.5"], parent: [P([0, 1.15, 1.9], 0, 4, 30, 2.75, 1.5), "film:1"], counsellor: [P([0, 0.95, -2.4], -16, 7, 28, 1.9, 1.35), "film:0.7"] };
const bundle = await rolldown({ input: ENTRY, resolve: { alias: { "@": at("../..") } }, logLevel: "warn", plugins: [{ name: "entry", resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? { code, moduleType: "js" } : null) }] });
const { output } = await bundle.generate({ format: "iife", minify: false });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const [name, [pose, shot]] of Object.entries(process.env.DOORS ? DOORS : {})) {
    const page = await browser.newPage({ viewport: { width: 720, height: 540 }, deviceScaleFactor: 1 }); await page.setContent("<body style='margin:0'></body>"); await page.addScriptTag({ content: output[0].code });
    await page.evaluate((p) => window.start(720, 540, p), pose); await page.evaluate((x) => window.shoot(x), shot);
    writeFileSync(at(`../../components/home/doors/${name}.webp`), Buffer.from((await page.evaluate(() => window.canvas.toDataURL("image/webp", 0.84))).split(",")[1], "base64")); await page.close();
  }
  if (!process.env.DOORS) {
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  page.on("console", (m) => console.log(m.text().slice(0, 1800))); page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.setContent("<body style='margin:0'></body>"); await page.addScriptTag({ content: output[0].code }); await page.evaluate(([a, b]) => window.start(a, b), [+w, +h]);
  for (const s of list.split(",")) writeFileSync(`${out}/${s.replace(/[:@#]/g, "-")}.jpg`, Buffer.from((await page.evaluate((x) => window.shoot(x), s)).split(",")[1], "base64"));
  }
} finally { await browser.close(); }
