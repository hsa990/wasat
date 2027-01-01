"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, scene, type Direction } from "./bus";
import Picture from "./Picture";
import css from "./scene.module.css";
import StillPlayer from "./StillPlayer";
import { filmTod } from "./shots";
import type { Stats, World } from "./world";

/** The scene each page of the app opens on. Every other page opens on the first picture of the film. */
const opening = (path: string) => (path.startsWith("/child") ? "threshold-dusk" : path.startsWith("/parent") ? "support-night" : undefined);
const IDLE: Stats = { calls: 0, triangles: 0, dpr: 0, scale: 0, fps: 0, avgFrameMs: 0, running: false, eye: [], lantern: [] };
declare global { interface Window { __wasat?: { scene: typeof scene; motion: typeof motion; stats: () => Stats } } }

/** Keeps the drawn picture in step with the story without re-rendering React. */
function describe(el: HTMLElement, d: Direction) {
  const tod = d.shot === "film" ? filmTod(d.progress) : d.tod;
  el.dataset.shot = d.shot; el.toggleAttribute("data-gate", d.shot === "film" && d.progress > 1);
  el.dataset.at = (d.shot === "travel" || d.shot === "waiting" || d.shot === "parent") && d.target ? d.target : "middle"; el.dataset.sky = tod > 1.4 ? "dawn" : tod > 0.6 ? "night" : "dusk";
  const show = d.shot !== "threshold" && d.shot !== "story";
  el.querySelectorAll<SVGElement>("[data-orb]").forEach((o) => { o.style.display = show && d.feelings.some((f) => f === o.dataset.orb) ? "" : "none"; });
}
/** After the words are on screen: starting WebGL can hold the page for half a second in a cold browser. */
function whenPainted(run: () => void) {
  let begun = false;
  const begin = () => { if (begun) return; begun = true; clearTimeout(limit); seen?.disconnect(); setTimeout(() => { if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 1200 }); else setTimeout(run, 100); }, 50); };
  const limit = setTimeout(begin, 3000);
  const seen = typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("paint")
    ? new PerformanceObserver((list) => { if (list.getEntriesByName("first-contentful-paint").length) begin(); }) : null;
  if (seen) seen.observe({ type: "paint", buffered: true }); else requestAnimationFrame(() => requestAnimationFrame(begin));
}
/** Null when there is no WebGL, or only one drawn by the processor, which would make every press wait. */
function openContext(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!/swiftshader|llvmpipe/i.test(name)) return gl;
  gl.getExtension("WEBGL_lose_context")?.loseContext(); return null;
}

export function MotionToggle() {
  const paused = useSyncExternalStore(motion.subscribe, motion.isPaused, () => false);
  const label = paused ? "تشغيل الحركة" : "إيقاف الحركة";
  return (
    <button type="button" className={css.toggle} aria-label={label} title={label} onClick={() => motion.setPaused(!paused)}>
      <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="currentColor">{paused ? <path d="M8 5.200c0-1 1.100-1.600 1.900-1.100l9.600 6.800c.7.500.7 1.700 0 2.200l-9.600 6.800c-.8.500-1.900-.1-1.900-1.100z" /> : <><rect x="5.500" y="4" width="4.500" height="16" rx="1.500" /><rect x="14" y="4" width="4.500" height="16" rx="1.500" /></>}</svg>
    </button>
  );
}

export default function SceneHost() {
  const path = usePathname() ?? "/", off = path.startsWith("/counsellor") || path.startsWith("/live");
  const host = useRef<HTMLDivElement>(null), hidden = useRef(off), ctl = useRef({ world: null as World | null, loading: false, gen: 0 });
  const [failed, setFailed] = useState(false), [ready, setReady] = useState(false), [first] = useState(() => opening(path)), firstShot = first ? "threshold" : "film";
  const still = useSyncExternalStore(scene.subscribe, () => scene.get().shot === "still", () => false);

  useEffect(() => {
    const c = ctl.current, el = host.current!;
    window.__wasat = { scene, motion, stats: () => c.world?.stats() ?? IDLE };
    const stop = scene.subscribe((d) => describe(el, d));
    return () => { stop(); c.gen++; c.world?.dispose(); c.world = null; c.loading = false; delete el.dataset.ready; };
  }, []);

  useEffect(() => {
    const c = ctl.current, el = host.current!;
    hidden.current = off;
    if (off) { c.world?.setActive(false); return; }
    if (c.world) { c.world.setActive(true); return; }
    if (c.loading) return;
    c.loading = true; const gen = c.gen, stale = () => gen !== c.gen;
    whenPainted(async () => {
      if (stale()) return;
      const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
      const context = openContext(canvas);
      if (!context) { console.info("wasat scene: no fast WebGL here, using the still picture."); setFailed(true); return; }
      try {
        const { createWorld } = await import("./world");
        if (stale()) { context.getExtension("WEBGL_lose_context")?.loseContext(); return; }
        let settled = 0;
        const world = await createWorld(el, canvas, context, {
          onReady: (ms) => { settled = window.setTimeout(() => { if (!stale()) { el.dataset.ready = "true"; setReady(true); } }, ms); },
          onLost: () => { clearTimeout(settled); delete el.dataset.ready; setReady(false); el.querySelector("canvas")!.style.opacity = "0"; },
          onTooSlow: () => { clearTimeout(settled); if (stale()) return; console.info("wasat scene: too slow here, using the still picture."); c.world = null; delete el.dataset.ready; setReady(false); setFailed(true); },
          onRestored: () => { el.querySelector("canvas")!.style.opacity = "1"; el.dataset.ready = "true"; setReady(true); },
        }, stale);
        if (stale()) { world?.dispose(); return; }
        c.world = world; if (hidden.current) world?.setActive(false);
      } catch (e) { if (!stale()) { console.info("wasat scene: using the still picture.", e); setFailed(true); } }
    });
  }, [off]);

  return (
    <>
      <div ref={host} aria-hidden className={`stage ${css.stage}`} data-shot={firstShot} data-sky="dusk" data-failed={failed || undefined} hidden={off} suppressHydrationWarning><Picture poster={!opening(path) && !off && (failed || !first)} />{ready || off ? null : <StillPlayer film={!opening(path)} failed={failed} first={opening(path) === first ? first : undefined} />}</div>
      {off || failed || still ? null : <MotionToggle />}
    </>
  );
}
