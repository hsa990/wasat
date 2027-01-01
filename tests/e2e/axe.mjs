// Usage: node tests/e2e/axe.mjs   (the server must already be running; BASE defaults to http://localhost:4310)
// Optional: W=1440 or W=390 checks one size only, so both can run side by side.
// Prints serious and critical axe-core findings for every interface at 1440 and 390 wide. Exits 1 if there are any.
// Words that lie on the 3D picture cannot be judged by axe (it does not see the pixels), so those are measured from a screenshot.
// A clean run is not proof of accessibility: keyboard and screen-reader checks are still needed.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:4310";
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const press = (page, name) => page.getByRole("button", { name, exact: true }).click();

const SCREENS = [
  { path: "/", name: "home", ready: (p) => p.locator("h1 + p").waitFor(), over: "h1 + p" },
  { name: "home gate", ready: async (p) => { await p.evaluate(() => document.querySelector("#enter").scrollIntoView({ behavior: "instant" })); await p.locator("#enter h2").waitFor(); await p.waitForTimeout(2500); }, over: "#enter h2" },
  { path: "/child", name: "child 1 threshold", ready: (p) => p.getByRole("heading", { name: "هذا فانوسك" }).waitFor() },
  { name: "child 2 story", ready: async (p) => { await press(p, "خلّنا نبدأ"); await press(p, "بدون صور"); await p.getByRole("heading", { name: "يوم سارة مع بابا" }).waitFor(); } },
  { name: "child 3 feelings", ready: async (p) => { await press(p, "أتخطى القصة"); await press(p, "فرح"); await p.getByRole("status").filter({ hasText: "فرح" }).waitFor(); } },
  { name: "child 4 choices", ready: async (p) => { await press(p, "أكمل"); await p.getByRole("button", { name: "أبغى أجلس مع ماما ولّا بابا" }).waitFor(); } },
  { name: "child 5 time, with whom", ready: async (p) => { await press(p, "أبغى أجلس مع ماما ولّا بابا"); await p.getByRole("heading", { name: "ودّك تجلس مع مين؟" }).waitFor(); } },
  { name: "child 6 time, what", ready: async (p) => { await press(p, "ماما"); await press(p, "نطلع سوا"); } },
  { name: "child 7 time sent", ready: async (p) => { await press(p, "أراجع طلبي"); await press(p, "أرسل الطلب"); await p.getByRole("heading", { name: "وصل طلبك لماما." }).waitFor(); } },
  { path: "/parent?as=mum", name: "parent picks a time", ready: async (p) => { await p.getByRole("button", { name: /نطلع سوا/ }).click(); await p.getByRole("radio").nth(2).check(); } },
  { name: "parent time set", ready: async (p) => { await press(p, "أثبّت الموعد"); await p.getByRole("heading", { name: "وصل الموعد لليان" }).waitFor(); } },
  { path: "/live", name: "live", ready: (p) => p.frameLocator("iframe").first().getByRole("button", { name: "خلّنا نبدأ" }).waitFor() },
  { path: "/parent", name: "parent sign-in", ready: (p) => p.getByRole("button", { name: "دخول ماما" }).waitFor() },
  { name: "parent inbox", ready: async (p) => { await press(p, "دخول بابا"); await p.getByText("ما وصلتك رسائل").waitFor(); } },
  { path: "/counsellor", name: "counsellor list", ready: (p) => p.getByRole("link", { name: /سلمان/ }).first().waitFor() },
  { name: "counsellor detail", ready: async (p) => { await p.getByRole("link", { name: /سلمان/ }).first().click(); await p.getByRole("radio").first().waitFor(); } },
  { name: "demo tools open", ready: (p) => press(p, "أدوات العرض") },
  { path: "/child", name: "child held message", ready: async (p) => {
    for (const b of ["خلّنا نبدأ", "بدون صور", "أتخطى القصة", "قلق", "أكمل", "كلّم ماما"]) await press(p, b);
    await p.getByRole("textbox").fill("أنا خايفه منه"); await press(p, "أراجع رسالتي"); await press(p, "أرسل الرسالة");
    await p.getByRole("heading", { name: "شكراً إنك قلت لنا." }).waitFor();
  } },
  { path: "/counsellor", name: "counsellor alert", ready: async (p) => { await p.getByRole("link", { name: /من رسالة موقوفة/ }).click(); await press(p, "أغلق التنبيه"); await p.getByRole("alert").filter({ hasText: "سبب الإغلاق" }).waitFor(); } },
];

/** The contrast that 99 of 100 pixels behind a text reach, and the size-dependent limit it has to meet. */
async function onPicture(page, selector) {
  const el = page.locator(selector).first();
  const { box, colour, need } = await el.evaluate((e) => {
    const r = document.createRange(); r.selectNodeContents(e);
    const q = [...r.getClientRects()].filter((x) => x.width > 2), s = getComputedStyle(e), px = parseFloat(s.fontSize);
    const x = Math.min(...q.map((a) => a.left)), y = Math.min(...q.map((a) => a.top));
    const out = { box: { x, y, width: Math.max(...q.map((a) => a.right)) - x, height: Math.max(...q.map((a) => a.bottom)) - y }, colour: s.color, need: px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5 };
    e.style.setProperty("color", "transparent", "important");
    return out;
  });
  await page.waitForTimeout(100);
  const shot = (await page.screenshot({ clip: box })).toString("base64");
  await el.evaluate((e) => e.style.removeProperty("color"));
  const low = await page.evaluate(async ([data, c]) => {
    const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
    const canvas = document.createElement("canvas"); canvas.width = img.width; canvas.height = img.height;
    const g = canvas.getContext("2d"); g.drawImage(img, 0, 0);
    const lum = (...rgb) => rgb.reduce((sum, v, i) => { const s = v / 255; return sum + [0.2126, 0.7152, 0.0722][i] * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4); }, 0);
    const text = lum(...c.match(/[\d.]+/g).slice(0, 3).map(Number)), d = g.getImageData(0, 0, img.width, img.height).data, all = [];
    for (let i = 0; i < d.length; i += 16) { const b = lum(d[i], d[i + 1], d[i + 2]); all.push((Math.max(text, b) + 0.05) / (Math.min(text, b) + 0.05)); }
    return all.sort((a, b) => a - b)[Math.floor(all.length / 100)];
  }, [shot, colour]);
  return { low, need };
}

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
let total = 0, broken = 0;
try {
  for (const [width, height] of [[1440, 900], [390, 844]].filter(([w]) => !process.env.W || +process.env.W === w)) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(10000);
    for (const screen of SCREENS) {
      try {
        if (screen.path) await page.goto(BASE + screen.path, { waitUntil: "load", timeout: 40000 });
        await screen.ready(page);
        await page.waitForTimeout(700);
        await page.evaluate(axe);
        const found = await page.evaluate(async () => {
          const r = await window.axe.run(document, { resultTypes: ["violations"] });
          return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
            .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.join(" "), why: n.failureSummary?.split("\n").slice(1, 2).join("").trim() })) }));
        });
        if (screen.over) {
          const { low, need } = await onPicture(page, screen.over);
          console.log(`     ${width}  words on the picture: ${low.toFixed(2)}:1, needs ${need}:1`);
          if (low < need) found.push({ id: "contrast-on-picture", impact: "serious", help: `measured ${low.toFixed(2)}:1`, nodes: [{ target: screen.over, why: "" }] });
        }
        total += found.length;
        console.log(`${found.length ? "BAD " : "ok  "} ${width}  ${screen.name}`);
        for (const v of found) { console.log(`       ${v.impact} ${v.id}: ${v.help}`); for (const n of v.nodes.slice(0, 4)) console.log(`         ${n.target}\n           ${n.why}`); }
      } catch (e) { broken += 1; console.log(`SKIP ${width}  ${screen.name}: ${String(e.message).split("\n")[0]}`); }
    }
    await page.close();
  }
} finally { await browser.close(); }
console.log(`\n${total} serious or critical, ${broken} screens not checked`);
process.exitCode = total || broken ? 1 : 0;
