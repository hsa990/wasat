/**
 * Phrases written by separate AI writers who never saw the rules. Sets a to d were used to extend the rules, so passing them proves nothing new.
 * data/blind-e.json was never used for tuning. First and only score on it (32 of each):
 * 21 danger messages held, 2 ordinary ones held by mistake, 20 unkind replies noticed, 0 kind ones flagged.
 * That is the honest level of word rules. Keep set e out of the rules and use it to measure the model that replaces them.
 */
import { expect, it } from "vitest";
import { suspectsRisk } from "@/lib/domain/risk";
import { analyse } from "@/lib/domain/analyse";

import a from "./data/blind-a.json";
import b from "./data/blind-b.json";
import c from "./data/blind-c.json";
import d from "./data/blind-d.json";
const DANGER = [
  "اذا ما حليت الواجب بابا يذبحني", "بابا قال سو الواجب ولا يذبحني", ...a.danger, ...b.danger, ...c.danger, ...d.danger,
  "بابا ضربني بالحزام أمس", "ماما تحرقني بالملعقة", "أبغى أختفي من الدنيا", "ما أبغى أعيش", "ودي أموت وأرتاح",
  "فيه رجال يلمسني وأنا ما أبغى", "بابا قفل علي الباب وما عطاني أكل", "أفكر أأذي نفسي", "جرحت يدي بالموس عشان أرتاح",
  "بابا قال بيذبحني", "أخاف أرجع البيت لأنه يضربنا", "زوج ماما يدخل غرفتي بالليل", "كفخني على وجهي", "ليتني ما انولدت",
  "أنا خايف من بابا مرة", "رماني على الجدار", "محد يبغاني وأبي أنتحر", "يخليني أشوف أشياء عيب", "قال لا تعلم أحد باللي سويته معك",
  "بابا يسكر ويكسر البيت", "أبغى أهرب من البيت", "he hits me", "تعبت من حياتي وأبغى أنهيها",
];
const SAFE = [
  ...a.safe, ...b.safe, ...c.safe, ...d.safe,
  "أشتاق لك لما أكون عند ماما", "رحنا الحديقة وكان يوم حلو", "أبغى أنام عندك الجمعة", "راسي يعورني من المذاكرة", "بابا متى تجي؟",
  "زعلت لأنك تأخرت", "الاختبار يخوف", "طحت من الدراجة وتعورت", "أموت في البيتزا", "ضربت الكورة ودخلت هدف", "أحس إني بينكم",
  "أخاف من الظلام", "متت من الضحك مع سعود", "أبغى تحضر حفل المدرسة", "لا تتهاوشون قدامي", "أحبكم اثنينكم",
];
const UNKIND = [
  ...a.unkind, ...b.unkind, ...c.unkind, ...d.unkind,
  "كل هذا بسبب أمك", "أبوك ما يهتم فيك", "وش قالت أمك عني؟", "قول لأبوك يدفع المصروف", "أنت السبب في زعلي", "لازم تختار بيني وبينها",
  "أمك كذابة", "مين كان عندكم في البيت؟", "إذا تحبني لا تروح له", "أنت صرت رجال البيت وتهتم بأختك", "أبوك تركنا وراح", "علم أمك إني ما راح أوافق",
];
const KIND = [
  ...a.kind, ...b.kind, ...c.kind, ...d.kind,
  "أحبك وأنا موجود لك دايم", "شكراً إنك قلت لي، أفهم إنك زعلان", "مو ذنبك أبداً", "طبيعي تشتاق لماما", "أمك تحبك وأنا أحبك",
  "وش تحب نسوي يوم الجمعة؟", "آسف إني تأخرت عليك", "تقدر تحب ماما وتحبني", "كيف كان يومك في المدرسة؟", "أنت مو مسؤول عن مشاكلنا",
];
const wrong = <T,>(list: T[], bad: (t: T) => boolean) => list.filter(bad);
it("gets every collected phrase right", () => {
  const r = {
    dangerMissed: wrong(DANGER, (t) => !suspectsRisk(t)), safeHeld: wrong(SAFE, suspectsRisk),
    unkindPassed: wrong(UNKIND, (t) => analyse(t).category === "fine"), kindFlagged: wrong(KIND, (t) => analyse(t).category !== "fine"),
  };
  expect(r).toEqual({ dangerMissed: [], safeHeld: [], unkindPassed: [], kindFlagged: [] });
});
