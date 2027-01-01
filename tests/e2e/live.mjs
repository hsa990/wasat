// Usage: node tests/e2e/live.mjs [folder for pictures]   (the server must be running; BASE defaults to http://localhost:4310)
// What the child sends on /live has to arrive on the parent's screen, the answer on the child's, and a message about danger only at the counsellor.
// A message is shown as arrived when the lantern lands (3 s), so this needs a graphics card. The alert, and everything with reduced motion, is shown at once.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:4310", out = process.argv[2];
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }); page.setDefaultTimeout(12000);
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const seat = (n) => page.frameLocator(`[data-seat="${n}"] iframe`), press = (f, name) => f.getByRole("button", { name, exact: true }).click();
const picture = (n) => out && page.screenshot({ path: `${out}/live-${n}.png` });
const write = async (child, to, text) => { await press(child, `كلّم ${to}`); await child.getByRole("textbox").fill(text); await press(child, "أراجع رسالتي"); await press(child, "أرسل الرسالة"); };
const START = ["خلّنا نبدأ", "بدون صور", "أتخطى القصة", "شوق", "أكمل"], news = (p, text) => p.getByRole("status").filter({ hasText: text }), crossing = (p) => p.locator("[data-crossing]").count();
const until = (from, ms) => page.waitForTimeout(Math.max(0, from + ms - Date.now()));
try {
  await page.goto(`${BASE}/live`); const child = seat("child"), parent = seat("parent"), counsellor = seat("counsellor");
  for (const b of START) await press(child, b);
  await page.waitForFunction(() => window.wasatFlight?.() > 0).catch(() => { throw new Error("The child's 3D world is not running here, so there is no flight to check."); });
  const inside = page.frames().find((f) => new URL(f.url()).pathname === "/parent"); await inside.evaluate(() => { window.__mark = true; });
  const text = "اشتقت لك اليوم."; await write(child, "بابا", text); let sent = Date.now();
  await until(sent, 1000); assert.equal(await parent.getByText(text).count(), 0, "the list shows the message before the lantern lands"); assert.equal(await news(page, "وصلت لبابا").count(), 0, "the news is early"); assert.equal(await crossing(page), 1, "no envelope");
  await until(sent, 1900); await picture("crossing");
  await parent.getByText(text).first().waitFor({ timeout: Math.max(1, sent + 4500 - Date.now()) }); await news(page, "رسالة الطفل وصلت لبابا.").waitFor({ timeout: 500 }); assert.equal(await crossing(page), 0);
  console.log(`ok   the message arrives at the chosen parent when the lantern lands (${Date.now() - sent} ms)`);
  assert.equal(await inside.evaluate(() => window.__mark && location.search), "?as=dad", "the parent's screen was loaded again"); console.log("ok   the parent's screen changes hands without loading again");
  await page.waitForTimeout(600); await picture(1);
  await child.getByRole("heading", { level: 1 }).filter({ hasText: "وصلت رسالتك" }).waitFor();
  await child.getByRole("button", { name: "رجوع", exact: true }).click(); await write(child, "ماما", "أنا خايفه منه ويضربني"); sent = Date.now();
  await news(page, "وصل تنبيه للمرشد").waitFor({ timeout: 1500 }); assert.equal(await crossing(page), 0, "an envelope with the alert"); await counsellor.getByText("ليان").first().waitFor();
  assert.equal(await parent.getByText("أنا خايفه").count(), 0); await page.waitForTimeout(600); await picture(2);
  console.log("ok   a message about danger reaches only the counsellor");
  const still = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }); still.setDefaultTimeout(12000); still.on("pageerror", (e) => errors.push(e.message));
  await still.goto(`${BASE}/live`); const quiet = still.frameLocator('[data-seat="child"] iframe'); for (const b of START) await press(quiet, b);
  await write(quiet, "بابا", text); await news(still, "رسالة الطفل وصلت لبابا.").waitFor({ timeout: 1500 }); assert.equal(await crossing(still), 0);
  await still.frameLocator('[data-seat="parent"] iframe').getByText(text).first().waitFor({ timeout: 1500 }); console.log("ok   with reduced motion it arrives at once, with no envelope");
  assert.deepEqual(errors, []); console.log("ok   no page errors");
} catch (e) { await picture("failed"); console.error("FAIL", e.message.slice(0, 600)); process.exitCode = 1; } finally { await browser.close(); }
