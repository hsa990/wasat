// Contact sheet and end-frame comparison for a video. Usage: node tests/inspect-video.mjs <video> <lastPlate.png> <out.png>
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const [video, plate, out] = process.argv.slice(2);
const files = { "/v.mp4": [readFileSync(video), "video/mp4"], "/p.png": [readFileSync(plate), "image/png"], "/": [Buffer.from("<body style='margin:0;background:#000'>"), "text/html"] };
const server = createServer((req, res) => {
  const f = files[req.url];
  if (!f) { res.writeHead(404).end(); return; }
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
  if (m) {
    const a = +m[1], b = m[2] ? +m[2] : f[0].length - 1;
    res.writeHead(206, { "content-type": f[1], "accept-ranges": "bytes", "content-range": `bytes ${a}-${b}/${f[0].length}`, "content-length": b - a + 1 }).end(f[0].subarray(a, b + 1));
  } else res.writeHead(200, { "content-type": f[1], "content-length": f[0].length, "accept-ranges": "bytes" }).end(f[0]);
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1440 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const info = await page.evaluate(async () => {
    const v = document.createElement("video"); v.muted = true; v.preload = "auto"; v.src = "/v.mp4";
    await new Promise((r, e) => { v.onloadeddata = r; v.onerror = () => e(new Error("video failed to load")); });
    const seek = (t) => new Promise((r) => { v.onseeked = () => r(); v.currentTime = t; });
    const c = document.createElement("canvas"); c.width = 1920; c.height = 1440; const x = c.getContext("2d");
    for (let i = 0; i < 16; i++) { await seek(Math.min(v.duration - 0.03, (v.duration * i) / 15)); x.drawImage(v, (i % 4) * 480, Math.floor(i / 4) * 270, 478, 268); }
    const p = new Image(); p.src = "/p.png"; await p.decode();
    x.drawImage(v, 0, 1090, 620, 349); x.drawImage(p, 640, 1090, 620, 349);
    const small = document.createElement("canvas"); small.width = 320; small.height = 180; const s = small.getContext("2d", { willReadFrequently: true });
    s.drawImage(v, 0, 0, 320, 180); const a = s.getImageData(0, 0, 320, 180).data;
    s.drawImage(p, 0, 0, 320, 180); const b = s.getImageData(0, 0, 320, 180).data;
    let sum = 0; for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    document.body.append(c);
    return { width: v.videoWidth, height: v.videoHeight, seconds: v.duration, meanEndFrameDifferenceOf255: +(sum / (320 * 180 * 3)).toFixed(2) };
  });
  console.log(JSON.stringify(info));
  await page.screenshot({ path: out });
} finally { await browser.close(); server.close(); }
