// Load speed on the running production build. Usage: BASE=http://localhost:4311 node tests/speed.mjs   (ONLY=film for the last part alone)
// Phone-sized page (390x844 @3). Each run is a new browser profile with an empty cache; one warm-up page first, because
// a new Chrome is always slow on its very first page. Prints medians. Last comes the film: an 8 s scroll through the home page,
// counting the frames that took longer than 25 ms, on a desktop window and on the phone page.
import { chromium } from "playwright-core";
const BASE = process.env.BASE ?? "http://localhost:4311", RUNS = +(process.env.RUNS ?? 4);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.floor(s.length / 2)]); };
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
async function load(path, cpu) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await page.addInitScript(() => {
    window.__m = { long: [], lcp: 0, cls: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__m.long.push(e.duration))).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__m.lcp = e.startTime; })).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__m.cls += e.value; })).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(cpu > 1 ? 4500 : 2500);
  const m = await page.evaluate(() => ({ ...window.__m, frame: window.__wasat?.scene?.stats?.() ?? window.__wasat?.stats ?? null }));
  await ctx.close();
  return { lcp: m.lcp, cls: m.cls, blocking: m.long.reduce((s, d) => s + Math.max(0, d - 50), 0), longest: Math.max(0, ...m.long) };
}
async function film(name, options) {
  const ctx = await browser.newContext(options), page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForSelector(".stage[data-ready=true]", { state: "attached", timeout: 20000 });
  await page.waitForTimeout(2500);
  const gaps = await page.evaluate(() => new Promise((done) => {
    const end = document.documentElement.scrollHeight - innerHeight, gaps = []; let from = 0, last = 0;
    const tick = (t) => { from ||= t; if (last) gaps.push(t - last); last = t; const q = (t - from) / 8000; scrollTo({ top: end * Math.min(1, q), behavior: "instant" }); if (q < 1) requestAnimationFrame(tick); else done(gaps); };
    requestAnimationFrame(tick);
  }));
  await ctx.close();
  console.log(`film  ${name.padEnd(10)} ${gaps.length} frames in 8 s   over 25 ms: ${gaps.filter((g) => g > 25).length}   longest ${Math.round(Math.max(...gaps))} ms`);
}
try {
  await load("/", 1);
  if (process.env.ONLY !== "film") for (const cpu of [1, 4]) for (const path of ["/", "/child", "/parent", "/counsellor"]) {
    const runs = []; for (let i = 0; i < (cpu === 1 ? 2 : RUNS); i++) runs.push(await load(path, cpu));
    console.log(`${cpu}x CPU  ${path.padEnd(12)} LCP ${median(runs.map((r) => r.lcp))} ms   blocking ${median(runs.map((r) => r.blocking))} ms   longest task ${median(runs.map((r) => r.longest))} ms   CLS ${Math.max(...runs.map((r) => r.cls)).toFixed(3)}`);
  }
  await film("1440x900", { viewport: { width: 1440, height: 900 } });
  await film("390x844 @3", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
} finally { await browser.close(); }
