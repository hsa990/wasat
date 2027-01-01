"use client";
import { lanternAt, motion } from "@/components/scene/bus";

/** No camera flights or glides: the device asks for less motion, or the child paused it. */
export const calm = () => motion.isPaused() || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The lantern can be seen to travel: a 3D world is running and motion is allowed. */
export const canFly = () => lanternAt.on && !calm();

/* Things that fly from the paper into the lantern. They carry a colour or an empty sheet, never a word or a name. */
const live = new Map<HTMLElement, string>();
function launch(key: string, style: string, frames: Keyframe[], timing: KeyframeAnimationOptions) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true"); el.dataset.flight = "";
  el.style.cssText = `position:fixed;z-index:15;pointer-events:none;${style}`;
  document.body.append(el); live.set(el, key);
  el.animate(frames, { fill: "both", ...timing }).onfinish = () => land(el);
}
function land(el: HTMLElement) { live.delete(el); el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); el.remove(); }
/** Takes everything off the screen at once, or only the light of one feeling. */
export function clearFlights(key?: string) { [...live].forEach(([el, k]) => { if (key === undefined || k === key) land(el); }); }
motion.subscribe(() => clearFlights());

const BALL = 30, STEPS = 7;
/** One feeling leaves its face and drops into the lantern. */
export function toLantern(face: DOMRect, colour: string, key = colour) {
  if (!lanternAt.on || calm() || live.size >= 3) return;
  const x = face.x + face.width / 2, y = face.y + face.height / 2, dx = lanternAt.x - x, dy = lanternAt.y - y, rise = innerWidth < 900 ? 70 : 110;
  const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    return { transform: `translate(${dx * t}px, ${dy * t - rise * 4 * t * (1 - t)}px) scale(${1 - 0.45 * t})`, opacity: i < STEPS ? 1 : 0 };
  });
  launch(key, `left:${x - BALL / 2}px;top:${y - BALL / 2}px;width:${BALL}px;height:${BALL}px;border-radius:50%;background:${colour};box-shadow:0 0 20px ${colour}`,
    frames, { duration: 420, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
}

/** The size of the folded letter, and when it is folded, above the rim and inside (ms). The world waits as long: LETTER in world.ts. */
const LETTER = { w: 96, h: 64, folded: 200, above: 560, inside: 780 };
const ENVELOPE = `<svg width="96" height="64" viewBox="0 0 96 64" style="display:block;overflow:visible"><rect x=".5" y=".5" width="95" height="63" rx="6" fill="#fff6e6" stroke="#d9c3a0"/><path d="M2 61 36 30h24l34 31" fill="#f8ead2" stroke="#d9c3a0" stroke-linejoin="round"/><path data-flap d="M2 3h92L52 36q-4 3-8 0z" fill="#fffaf0" stroke="#d9c3a0" stroke-linejoin="round" style="transform-origin:48px 3px"/><circle data-seal cx="48" cy="34" r="6.5" fill="#ffc857" stroke="#c98a1b" style="transform-origin:48px 34px"/></svg>`;

/**
 * The letter folds into a small closed envelope, rises in an arc and drops through the open top of the lantern.
 * It is empty on purpose: the child's words stay in the app. It never crosses the bars: below the rim it is cut away.
 */
export function letterToLantern(paper: DOMRect) {
  if (calm() || !lanternAt.on) return;
  const { w, h, folded, above, inside } = LETTER, at = lanternAt, root = document.createElement("div");
  root.setAttribute("aria-hidden", "true"); root.dataset.flight = "";
  root.style.cssText = "position:fixed;inset:0;z-index:15;pointer-events:none";
  root.innerHTML = `<div data-move style="position:absolute;left:0;top:0"><div data-sheet style="position:absolute;width:${paper.width}px;height:${paper.height}px;left:${-paper.width / 2}px;top:${-paper.height / 2}px;border-radius:10px;background:linear-gradient(transparent 35px,#eadbc0 0) 0 14px/100% 36px,#fff6e6;box-shadow:0 28px 56px -24px rgb(28 20 66 / .55)"></div><div data-envelope style="position:absolute;left:${-w / 2}px;top:${-h / 2}px;border-radius:6px;box-shadow:0 14px 24px -10px rgb(28 20 66 / .6)">${ENVELOPE}</div></div>`;
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-${name}]`)!;
  document.body.append(root); live.set(root, "letter");

  /* Small enough for the opening, and for the gap between the rim and the lid. */
  const size = Math.min(1, (at.width * 0.8) / w, ((at.rim - at.lid) * 0.92) / h), gone = h * size * 0.6;
  const from = { x: paper.x + paper.width / 2, y: paper.y + paper.height / 2 }, top = { x: at.x, y: at.rim - gone }, side = Math.max(at.width, 80);
  /* It comes in from the side, under the lid. */
  const c1 = innerWidth < 900 ? { x: top.x + side * 1.7, y: from.y * 0.7 + top.y * 0.3 } : { x: from.x - 60, y: Math.min(from.y, top.y) - 150 }, c2 = { x: top.x + side * 1.5, y: top.y - 6 };
  const place = (x: number, y: number, s: number, turn: number) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${s})`;
  const path = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, n = 1 - t, b = (k: "x" | "y") => n ** 3 * from[k] + 3 * n * n * t * c1[k] + 3 * n * t * t * c2[k] + t ** 3 * top[k];
    return { transform: place(b("x"), b("y"), 1 + (size - 1) * t, Math.sin(t * Math.PI) * 9), offset: (folded + (above - folded) * (1 - (1 - t) ** 1.25)) / inside };
  });
  part("move").animate([{ transform: place(from.x, from.y, 1, 0), offset: 0 }, ...path.slice(0, -1), { ...path[12]!, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" }, { transform: place(top.x, at.rim + gone, size, 0) }], { duration: inside, fill: "both" })
    .onfinish = () => land(root);
  root.animate([{ clipPath: "inset(0)" }, { clipPath: "inset(0)", offset: above / inside }, { clipPath: `inset(0 0 ${innerHeight - at.rim}px)`, offset: above / inside }, { clipPath: `inset(0 0 ${innerHeight - at.rim}px)` }], { duration: inside, fill: "both" });
  part("sheet").animate([{ transform: "none", opacity: 1 }, { transform: `scale(${Math.max(0.55, w / paper.width)}, ${(h * 1.1) / paper.height})`, opacity: 1, offset: 0.6 }, { transform: `scale(${w / paper.width}, ${h / paper.height})`, opacity: 0 }], { duration: folded, easing: "cubic-bezier(0.4, 0, 0.3, 1)", fill: "both" });
  part("envelope").animate([{ opacity: 0, transform: "scale(1.6)" }, { opacity: 1, transform: "none" }], { duration: 90, delay: folded - 90, easing: "ease-out", fill: "both" });
  part("flap").animate([{ transform: "scaleY(-0.8)" }, { transform: "scaleY(1)" }], { duration: 130, delay: folded - 30, easing: "ease-in-out", fill: "both" });
  part("seal").animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 90, delay: folded + 90, easing: "ease-out", fill: "both" });
}
