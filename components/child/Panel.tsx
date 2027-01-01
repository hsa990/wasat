"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "@/components/scene/bus";
import { useGlide } from "@/components/ui/glide";

export const useMotionPaused = () => useSyncExternalStore(motion.subscribe, motion.isPaused, () => false);

interface PanelProps {
  step: string; dir: 1 | -1; lamp: string; children: React.ReactNode; onClickCapture?: React.MouseEventHandler;
  /** While the lantern flies the paper steps aside, and only a small caption stays. */
  way: boolean;
  /** This screen uses the whole window instead of the column. */
  open: boolean;
  /** Straight from the server, before the script has started: shown at once, with no entrance. */
  first: boolean;
}
/** The sheet stays mounted between steps and glides to its new height instead of jumping. */
export function Panel({ step, dir, lamp, way, open, first, children, onClickCapture }: PanelProps) {
  const ref = useRef<HTMLElement>(null);
  const paused = useMotionPaused();
  /* The screen that came with the page keeps standing still; entrances begin with the next one. */
  const [born, leave] = useState(first ? step : null);
  if (born !== null && born !== step) leave(null);
  useGlide(ref, step);
  /* Fast clicking may have marked some words; the mark must not carry over to the next screen. */
  useLayoutEffect(() => { ref.current!.scrollTop = 0; getSelection()?.removeAllRanges(); }, [step]);

  /* A new screen may appear under a resting mouse. Nothing is highlighted until the mouse really moves. */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    let from = pointer.current;
    el.dataset.fresh = "";
    const move = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      from ??= pointer.current;
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 4) delete el.dataset.fresh;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [step]);

  useEffect(() => {
    const el = ref.current!;
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv || vv.scale > 1.05) return;
      const keyboard = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.setProperty("--keyboard", `${keyboard > 80 ? keyboard : 0}px`);
      el.style.setProperty("--visible", keyboard > 80 ? `${vv.height}px` : "100svh");
    };
    fit();
    vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
    return () => { vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); };
  }, []);

  const vars = { "--lamp": lamp, "--from": `${dir * -16}px` } as React.CSSProperties;
  return <section ref={ref} className="panel child-panel" style={vars} data-way={way ? "" : undefined} data-open={open ? "" : undefined} data-calm={paused || born === step ? "" : undefined} onClickCapture={onClickCapture}>{children}</section>;
}

/** Scrolls inside the sheet. When there is more to read, a line appears above the actions and the area takes keyboard focus. */
export function Body({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!, sheet = el.parentElement!;
    const check = () => {
      const overflows = el.scrollHeight > el.clientHeight + 4;
      sheet.dataset.more = String(overflows && el.scrollTop + el.clientHeight < el.scrollHeight - 6);
      if (overflows) { el.tabIndex = 0; el.setAttribute("role", "group"); el.setAttribute("aria-label", label); }
      else { el.removeAttribute("tabindex"); el.removeAttribute("role"); el.removeAttribute("aria-label"); }
    };
    const ro = new ResizeObserver(check);
    ro.observe(el); ro.observe(el.firstElementChild!);
    el.addEventListener("scroll", check, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", check); };
  }, [label]);
  return <div ref={ref} className="panel-body"><div className="child-in grid gap-4">{children}</div></div>;
}

export function Foot({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const said = useRef("");
  /* In short windows the actions scroll with the words, so a new error is brought into view. */
  useEffect(() => {
    const note = ref.current!.querySelector("[role=alert]"), text = note?.textContent ?? "";
    if (text && text !== said.current) note!.scrollIntoView({ block: "nearest" });
    said.current = text;
  });
  return <div ref={ref} className="panel-foot child-in">{children}</div>;
}