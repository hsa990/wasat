// Usage: node tests/e2e/journey.mjs        (the server must already be running; BASE defaults to http://localhost:4310)
// Optional: W=390 H=844 for a phone-sized run, SHOTS=<folder> to keep a picture of every step.
// One tab, one story, roles changed through the demo panel so the in-memory state survives. Exits 1 on the first broken step.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "http://localhost:4310";
const W = +(process.env.W ?? 1440), H = +(process.env.H ?? 900);
const started = Date.now();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(8000);
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/favicon|404/.test(m.text())) problems.push(`console: ${m.text().slice(0, 300)}`); });

const button = (name, scope = page) => scope.getByRole("button", { name, exact: typeof name === "string" });
const press = (name, scope) => button(name, scope).click();
const heading = (name) => page.getByRole("heading", { name, exact: typeof name === "string" }).waitFor();
const bodyText = () => page.locator("body").innerText();

let count = 0;
async function step(name, run) {
  try { await run(); } catch (e) {
    console.log(`FAIL ${name}\n     ${String(e.message).split("\n").slice(0, 6).join("\n     ")}\n     at ${page.url()}`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/fail.png` }).catch(() => {});
    throw e;
  }
  count += 1;
  console.log(`ok   ${name}`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${String(count).padStart(2, "0")}.png` });
}

const tools = () => page.getByRole("dialog", { name: "أدوات العرض" });
async function openTools() { await press(/^أدوات العرض/); await tools().waitFor(); }
async function become(role, path) {
  await openTools();
  await tools().getByRole("link", { name: role, exact: true }).click();
  await page.waitForURL((u) => u.pathname === path);
}
async function setFlag(name, on) {
  await openTools();
  await tools().getByRole("switch", { name }).setChecked(on);
  await page.keyboard.press("Escape");
}
async function writeTo(parent, text) {
  await press(`كلّم ${parent}`);
  await page.getByRole("textbox", { name: `رسالتك ل${parent}` }).fill(text);
  await press("أراجع رسالتي");
  await page.getByText(`ل${parent}`, { exact: true }).waitFor();
  await page.getByText(text, { exact: true }).waitFor();
}
/** Signs in as one parent, proves the inbox is empty and says nothing about the other parent. */
async function seesNothing(parent, other) {
  await press(`دخول ${parent}`);
  await page.getByText("ما وصلتك رسائل").waitFor();
  const text = await page.locator("main").innerText();
  assert.ok(!text.includes(other), `${parent}'s inbox mentions ${other}`);
  await press("خروج");
  await button(`دخول ${other}`).waitFor();
}

const MESSAGE = "اليوم رحت الحديقة وانبسطت، وكنت أبغى أقول لك.";
const RISKY = "أنا خايفه منه ويضربني";
const REASON = "تواصلت مع الطفل، وأحلت الحالة لمساندة الطفل 116111.";
const WISH = "أبغى نلعب سوا";
let alternative = "", time = "", together = "";

try {
  await page.goto(`${BASE}/child`, { waitUntil: "load", timeout: 40000 });

  await step("child sees the privacy promise before starting", async () => {
    await heading("هذا فانوسك");
    await page.getByText("كلامك هنا خاص فيك. لا ماما ولا بابا يشوفونه إلا إذا ضغطت إرسال.").waitFor();
    await press("خلّنا نبدأ");
  });

  await step("child sets a picture code, hides everything, and comes back with it", async () => {
    const pictures = page.getByRole("group", { name: "الصور" }).getByRole("button");
    for (const n of [0, 2, 4]) await pictures.nth(n).click();
    await press("أحفظ صوري");
    await heading("يوم سارة مع بابا");
    await press("إخفاء");
    await page.waitForFunction(() => document.title === "نجوم");
    await button(/^أدوات العرض/).waitFor({ state: "detached" });
    const hidden = await page.evaluate(() => document.body.innerText);
    for (const word of ["سارة", "فانوس", "ماما", "بابا", "وَسَط", "أدوات"]) assert.ok(!hidden.includes(word), `hidden screen still shows «${word}»`);
    await press("أكمل");
    for (const n of [0, 2, 4]) await pictures.nth(n).click();
    await heading("يوم سارة مع بابا");
  });

  await step("child goes through Sara's story and picks two feelings", async () => {
    const title = page.getByRole("heading", { level: 1 }), beats = new Set([await title.innerText()]);
    for (let beat = 1; beat < 4; beat++) {
      const before = await title.innerText();
      await press("وبعدين؟");
      await page.waitForFunction((old) => { const h = document.querySelector("h1"); return h && h.innerText !== old && h === document.activeElement; }, before);
      beats.add(await title.innerText());
    }
    assert.equal(beats.size, 4, "the story should have four different beats");
    await heading("وش تسوي سارة؟");
    for (const choice of ["تكلّم ماما", "تخليه لنفسها", "تكلّم أحد ثاني ترتاح له"]) await button(choice).waitFor();
    await press("تخليه لنفسها");
    await press("وأنت، كيف تحس اليوم؟"); await heading("كيف تحس اليوم؟");
    await press("أكمل");
    await page.getByRole("alert").filter({ hasText: "اختر شعور واحد" }).waitFor();
    await press("فرح"); await press("شوق");
    assert.equal(await button("فرح").getAttribute("aria-pressed"), "true");
    await page.getByRole("status").filter({ hasText: "فرح وشوق مع بعض" }).waitFor();
    await press("أكمل"); await heading("وش يساعدك الحين؟");
  });

  await step("a lost connection keeps the child's words", async () => {
    await writeTo("ماما", MESSAGE);
    await setFlag("قطع الاتصال", true);
    await press("أرسل الرسالة");
    await page.getByRole("alert").filter({ hasText: "ما وصلت الرسالة" }).waitFor();
    await page.getByText(MESSAGE, { exact: true }).waitFor();
    await setFlag("قطع الاتصال", false);
  });

  await step("child hides while the letter flies, and nothing of it stays on the hidden screen", async () => {
    /* Only in the 3D world does anything fly; without it this still proves that hiding right after sending is clean. */
    await press("أحاول مرة ثانية");
    if (await page.locator(".stage[data-ready=true]").count()) {
      await page.locator("[data-flight]").first().waitFor({ state: "attached" });
      /* The caption is on screen for two seconds only, so the axe run never meets it. */
      const ratio = await page.locator(".child-panel[data-way] h1").evaluate((h) => {
        const light = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const [x, y] = [getComputedStyle(h).color, getComputedStyle(h.closest(".child-panel")).backgroundColor].map(light).sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
      });
      assert.ok(ratio >= 4.5, `the caption under the flying letter cannot be read: ${ratio.toFixed(1)}:1`);
    }
    await press("إخفاء");
    await page.waitForFunction(() => document.title === "نجوم");
    assert.equal(await page.locator("[data-flight]").count(), 0, "a flying letter stayed on the hidden screen");
    assert.ok(!(await bodyText()).includes("ماما"), "the hidden screen names a parent");
    await press("أكمل");
    const pictures = page.getByRole("group", { name: "الصور" }).getByRole("button");
    for (const n of [0, 2, 4]) await pictures.nth(n).click();
  });

  await step("child has sent the message to mum", async () => { await heading("وصلت رسالتك لماما."); });

  await step("dad sees nothing, and no hint of it", async () => {
    await become("الأم أو الأب", "/parent");
    await seesNothing("بابا", "ماما");
  });

  await step("mum reads it and gets coaching on a blaming reply", async () => {
    await press("دخول ماما");
    await press(new RegExp(MESSAGE.slice(0, 20)));
    await page.getByText(MESSAGE, { exact: true }).waitFor();
    await page.getByRole("textbox", { name: "ردّك" }).fill("ليه ما قلتي لي من قبل؟");
    /* A nervous double tap: the second one must never land on a button that sends the reply unread. */
    await button("راجع ردّي").click({ trial: true }); /* the paper has come to rest */
    const spot = await button("راجع ردّي").boundingBox();
    for (const wait of [90, 90, 160, 160]) { await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2); await page.waitForTimeout(wait); }
    await heading("ممكن يوصل كأنه لوم");
    await page.getByText("تحليل تجريبي في هذا النموذج").waitFor();
    await button("أرسل ردّي مثل ما هو").waitFor();
    assert.equal(await page.getByText("وصل ردّك لليان").count(), 0, "a double tap sent the reply");
    if (W < 900) {
      /* A phone on its side: the field and the main action can both be reached by scrolling. */
      await page.setViewportSize({ width: 844, height: 390 });
      for (const what of [page.getByRole("textbox", { name: "ردّك" }), button("أستخدم الاقتراح")]) {
        await what.scrollIntoViewIfNeeded();
        await what.click({ trial: true });
      }
      await page.setViewportSize({ width: W, height: H });
    }
    await press("أستخدم الاقتراح");
    alternative = await page.getByRole("textbox", { name: "ردّك" }).inputValue();
    assert.ok(alternative.length > 10 && !/ليش|ليه/.test(alternative), "the suggestion did not reach the field");
  });

  await step("mum sends the reply", async () => {
    await press("أرسل الرد");
    await heading("وصل ردّك لليان");
  });

  await step("child reads mum's reply", async () => {
    await become("الطفل", "/child");
    await press(/^رسائلي/); await heading("رسائلي");
    await press(/ردّت عليك ماما/);
    await heading("رد ماما");
    await page.getByText(alternative, { exact: true }).waitFor();
  });

  await step("child asks to meet the counsellor", async () => {
    await press("أرجع للخيارات"); await heading("وش يساعدك الحين؟");
    await press("كلّم المرشد");
    await page.getByRole("textbox").fill("أبغى أتكلم عن البيتين.");
    await press("أرسل الطلب");
    await heading("وصل طلبك للمرشد");
  });

  await step("counsellor reviews and schedules it", async () => {
    await become("المرشد", "/counsellor");
    await page.getByRole("link", { name: /ليان.*جديد/ }).first().click();
    await heading("طلب لقاء من ليان");
    await page.getByText("أبغى أتكلم عن البيتين.", { exact: true }).waitFor();
    assert.ok(!(await bodyText()).includes(MESSAGE), "the counsellor can see the private message");
    await press("أبدأ المراجعة");
    await heading("اختر موعد اللقاء");
    assert.ok(await page.getByRole("radio", { name: /محجوز/ }).first().isDisabled(), "a taken time can be chosen");
    await press("أثبّت الموعد");
    await page.getByRole("alert").filter({ hasText: "اختر وقت" }).waitFor();
    const free = page.getByRole("radio", { disabled: false }).first();
    time = await free.getAttribute("aria-label");
    await free.check();
    await press("أثبّت الموعد");
    await heading(time);
  });

  await step("child sees the time", async () => {
    await become("الطفل", "/child");
    await press(/^رسائلي/); await press("أرجع للخيارات");
    await press(/أتابع طلب اللقاء/);
    await heading("عندك موعد مع المرشد");
    await page.getByText(time, { exact: true }).waitFor();
  });

  await step("child asks dad for time together", async () => {
    await press("أرجع للخيارات"); await press("أبغى أجلس مع ماما ولّا بابا"); await heading("ودّك تجلس مع مين؟");
    await press("بابا"); await press("نلعب سوا");
    assert.equal(await page.getByRole("textbox").inputValue(), WISH);
    await press("أراجع طلبي"); await page.getByText("أبغى أجلس مع بابا", { exact: true }).waitFor(); await page.getByText(WISH, { exact: true }).waitFor();
    await press("أرسل الطلب"); await heading("وصل طلبك لبابا.");
  });

  await step("mum sees nothing of it, and dad sets a time", async () => {
    await become("الأم أو الأب", "/parent");
    await press("دخول ماما"); await button(new RegExp(MESSAGE.slice(0, 20))).waitFor();
    const mums = await page.locator("main").innerText(); assert.ok(!mums.includes(WISH) && !mums.includes("بابا"), "mum's inbox gives dad's request away");
    await press("خروج"); await press("دخول بابا"); await press(/طلب وقت جديد/); await heading("ليان ودّها تجلس معك");
    await press("أثبّت الموعد"); await page.getByRole("alert").filter({ hasText: "اختر وقت أول" }).waitFor();
    await page.getByRole("radio").first().check(); await press("أثبّت الموعد"); await heading("وصل الموعد لليان");
    await press("أغيّر الموعد"); const other = page.getByRole("radio").nth(3); together = await other.getAttribute("aria-label");
    await other.check(); await press("أثبّت الموعد الجديد"); await page.getByText(together, { exact: true }).waitFor();
  });

  await step("child sees the time with dad, and may call it off", async () => {
    await become("الطفل", "/child"); await press(/^رسائلي/); await press(/بابا اختار الوقت/);
    await heading("موعدك مع بابا"); await page.getByText(together, { exact: true }).waitFor();
    await press("ألغي الموعد"); await press("إيه، ألغيه"); await heading("ألغيت الطلب");
    await become("الأم أو الأب", "/parent"); await press("دخول بابا"); await press(/ليان ألغت الطلب/); await heading("ليان ألغت الطلب");
    await become("الطفل", "/child");
  });

  await step("demo data resets after a confirmation", async () => {
    await openTools();
    await press("أرجّع البيانات من البداية", tools()); await press("أرجّعها", tools());
    await tools().getByRole("status").filter({ hasText: "رجعت البيانات من البداية" }).waitFor();
    await page.keyboard.press("Escape");
  });

  await step("risk: a worrying message is held, calmly, with official numbers", async () => {
    /* The reset starts the child from the beginning, so the next visitor finds nothing of the last one. */
    await press("خلّنا نبدأ"); await press("بدون صور"); await press("أتخطى القصة");
    await press("قلق"); await press("أكمل"); await heading("وش يساعدك الحين؟");
    await writeTo("بابا", RISKY);
    await press("أرسل الرسالة");
    await heading("شكراً إنك قلت لنا.");
    await page.getByText("ما أرسلناه لماما ولا بابا").waitFor();
    for (const n of ["116111", "1919", "911"]) assert.equal(await page.locator(`.panel a[href="tel:${n}"]`).count(), 1, `number ${n}`);
    for (const [width, height] of W < 900 ? [[W, H], [360, 640], [320, 568], [844, 390]] : [[W, H], [900, 450]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(500);
      const free = await page.evaluate(() => {
        const r = document.querySelector('.panel a[href="tel:911"]').getBoundingClientRect(), foot = document.querySelector(".panel-foot > .btn-primary").getBoundingClientRect();
        const over = r.right > foot.left && r.left < foot.right ? foot.top : innerHeight;
        return Math.min(innerHeight, over) - r.bottom;
      });
      assert.ok(free >= 0, `911 is ${Math.round(-free)} px out of sight at ${width}x${height}`);
    }
    await page.setViewportSize({ width: W, height: H });
  });

  await step("risk: neither parent sees anything", async () => {
    await become("الأم أو الأب", "/parent");
    await seesNothing("بابا", "ماما");
    await seesNothing("ماما", "بابا");
  });

  await step("risk: counsellor reads the alert and cannot close it without a reason", async () => {
    await become("المرشد", "/counsellor");
    await page.getByRole("heading", { name: "تنبيه واحد يحتاجك" }).first().waitFor();
    await page.getByRole("link", { name: /ليان.*من رسالة موقوفة/ }).first().click();
    await heading("تنبيه بخصوص ليان");
    await page.getByText(RISKY, { exact: true }).waitFor();
    await press("أغلق التنبيه");
    await page.getByRole("alert").filter({ hasText: "اكتب سبب الإغلاق" }).waitFor();
    assert.equal(await page.getByRole("dialog", { name: /إغلاق التنبيه/ }).count(), 0, "asked to confirm without a reason");
  });

  await step("risk: counsellor closes it with a reason, and it is kept", async () => {
    await page.getByRole("textbox", { name: "سبب الإغلاق" }).fill(REASON);
    await press("أغلق التنبيه");
    await press("أغلق التنبيه", page.getByRole("dialog", { name: /إغلاق التنبيه/ }));
    await page.getByText(REASON, { exact: true }).waitFor();
    if (W < 900) await press("رجوع للقائمة");
    await page.getByText("ما فيه تنبيهات مفتوحة.").waitFor();
    await page.getByText("المنتهية (1)").waitFor();
  });

  await step("no errors were logged on the way", async () => { assert.deepEqual(problems, []); });
  console.log(`\nPASS ${count} steps at ${W}x${H} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
} catch {
  if (problems.length) console.log("     logged:", problems.slice(0, 5));
  console.log(`\nFAILED after ${count} steps at ${W}x${H}, ${((Date.now() - started) / 1000).toFixed(1)} s`);
  process.exitCode = 1;
} finally { await browser.close(); }
