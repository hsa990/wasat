"use client";
import { useLayoutEffect, type RefObject } from "react";
import { motion } from "@/components/scene/bus";

/* The last sheet on screen. Kept here, not in the component, so a screen that brings its own panel still glides from it. */
let height = 0, way = false, open = false, leftAt = 0;
let run: { play: Animation; words: Animation[]; from: number; to: number } | null = null;

/** On wide screens the paper opens from its middle. The words keep to its top edge and the actions to its bottom edge, so nothing
    jumps or stands outside the paper on the way. */
function follow(panel: HTMLElement, grown: number, timing: KeyframeAnimationOptions) {
  return [...panel.children].map((el) => {
    const first: Keyframe = { transform: `translateY(${(el.classList.contains("panel-foot") ? -grown : grown) / 2}px)` }, last: Keyframe = { transform: "translateY(0)" };
    if (grown > 0 && el.classList.contains("panel-body")) { first.clipPath = `inset(0 0 ${grown}px)`; last.clipPath = "inset(0 0 0px)"; }
    return el.animate([first, last], { ...timing, composite: "add" });
  });
}

/** The height the eye sees now, which differs from the real one while a glide is still running. */
function seen() {
  if (run?.play.playState !== "running") return height;
  return run.from + (run.to - run.from) * (run.play.effect?.getComputedTiming().progress ?? 1);
}

/** When `key` changes, the panel's paper glides from its old height to the new one. The words are never stretched. */
export function useGlide(ref: RefObject<HTMLElement | null>, key: string | number) {
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    if (leftAt && performance.now() - leftAt > 100) { height = 0; way = open = false; run = null; }
    leftAt = 0;
    const next = el.offsetHeight, from = seen(), wasWay = way, wasOpen = open;
    way = el.dataset.way !== undefined; open = el.dataset.open !== undefined; height = next;
    /* Only paper glides: not the full window of feelings, nor the child's wide screens, which have no card. */
    const paper = !open && !wasOpen && !(innerWidth >= 900 && el.classList.contains("child-panel"));
    run?.play.cancel(); run?.words.forEach((a) => a.cancel()); run = null;
    if (from && paper && !way && !wasWay && Math.abs(next - from) > 4 && innerHeight > 520 && !motion.isPaused() && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const easing = "cubic-bezier(0.16, 1, 0.3, 1)", timing = { duration: innerWidth < 900 ? 300 : 320, easing };
      run = innerWidth < 900
        ? { play: el.animate([{ transform: `translateY(${next - from}px)` }, { transform: "none" }], timing), words: [], from, to: next }
        : { play: el.animate([{ transform: `scaleY(${from / next})` }, { transform: "none" }], { ...timing, pseudoElement: "::before" }), words: follow(el, next - from, timing), from, to: next };
    }
    const ro = new ResizeObserver(() => { height = el.offsetHeight; });
    ro.observe(el);
    return () => { ro.disconnect(); leftAt = performance.now(); };
  }, [ref, key]);
}
