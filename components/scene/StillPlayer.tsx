"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { scene } from "./bus";
import css from "./scene.module.css";
import { FOLDER, FRAMES, stillFor, WHOLE } from "./stills";

const watch = (query: string) => (run: () => void) => { const q = matchMedia(query); q.addEventListener("change", run); return () => q.removeEventListener("change", run); };
const WIDE = "(min-width: 900px)", FILM_WIDE = "(min-width: 900px), (min-aspect-ratio: 1/1)";
/* Nearly square windows and large tablets held upright: the wide view, with more sky and ground. The same line is in Picture.tsx and scene.module.css. */
const FILM_TALL = "(min-width: 900px) and (max-aspect-ratio: 9/7), (min-aspect-ratio: 1/1) and (max-aspect-ratio: 9/7)";
const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
const shown = (el: HTMLElement | null) => el?.closest<HTMLElement>(".stage")?.setAttribute("data-stills", "");

/** The opening film, one picture after another as the page moves. The few that carry the story come first, the rest fill in between. */
function Reel() {
  const canvas = useRef<HTMLCanvasElement>(null), wide = useSyncExternalStore(watch(FILM_WIDE), () => matchMedia(FILM_WIDE).matches, () => true), tall = useSyncExternalStore(watch(FILM_TALL), () => matchMedia(FILM_TALL).matches, () => false), size = tall ? "tall" : wide ? "wide" : "narrow";
  useEffect(() => {
    const el = canvas.current!, c = el.getContext("2d", { alpha: false }), frames: (HTMLImageElement | undefined)[] = []; let gone = false, drawn: HTMLImageElement | undefined;
    if (!c) return;
    const paint = () => {
      const at = Math.round((scene.get().progress / 1.25) * (FRAMES - 1)); let best: HTMLImageElement | undefined;
      for (let d = 0; d < FRAMES && !best; d++) best = frames[at - d] ?? frames[at + d];
      if (!best || best === drawn || scene.get().shot !== "film") return;
      if (el.width !== best.naturalWidth || el.height !== best.naturalHeight) { el.width = best.naturalWidth; el.height = best.naturalHeight; }
      c.drawImage(best, 0, 0); drawn = best; el.parentElement!.dataset.on = ""; shown(el);
    };
    const order: number[] = []; /* Someone saving data gets every sixth picture. */
    const thrifty = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    for (const step of thrifty ? [18, 6] : [18, 6, 3, 1]) for (let i = 0; i < FRAMES; i += step) if (!order.includes(i)) order.push(i);
    const next = async () => { for (let i = order.shift(); i !== undefined && !gone; i = order.shift()) { try { const f = await load(`${FOLDER}/film-${size}/${i}.webp`); if (gone) return; frames[i] = f; paint(); } catch { /* its neighbours stand in */ } } };
    for (let i = 0; i < 4; i++) void next();
    const stop = scene.subscribe(paint);
    return () => { gone = true; stop(); };
  }, [size]);
  return <div className={css.reel}><canvas ref={canvas} /></div>;
}

/** Behind the app's screens: the picture of this moment, laid over the last one. */
function View({ name }: { name: string }) {
  const wide = useSyncExternalStore(watch(WIDE), () => matchMedia(WIDE).matches, () => true), host = useRef<HTMLDivElement>(null);
  const [views, setViews] = useState<{ src: string; whole: boolean }[]>([]), src = `${FOLDER}/${wide ? "wide" : "narrow"}/${name}.webp`;
  useEffect(() => {
    let gone = false, timer = 0;
    load(src).then(() => {
      if (gone) return;
      const view = { src, whole: WHOLE.has(name.split("-")[0]!) };
      setViews((v) => [...v.filter((x) => x.src !== src).slice(-1), view]); shown(host.current);
      timer = window.setTimeout(() => setViews([view]), 700);
    }, () => undefined);
    return () => { gone = true; clearTimeout(timer); };
  }, [src, name]);
  /* On a phone the picture stands above the sheet, so it has to know where the sheet begins. */
  useEffect(() => {
    let sheet: HTMLElement | null = null; const el = host.current!;
    const read = () => { if (sheet?.offsetTop) el.style.setProperty("--sheet", `${sheet.offsetTop}px`); else el.style.removeProperty("--sheet"); };
    const size = new ResizeObserver(read), find = () => { const p = document.querySelector<HTMLElement>(".panel"); if (p !== sheet) { size.disconnect(); sheet = p; if (p) size.observe(p); } read(); };
    const tree = new MutationObserver(find); tree.observe(document.body, { childList: true, subtree: true }); find(); addEventListener("resize", read);
    return () => { tree.disconnect(); size.disconnect(); removeEventListener("resize", read); };
  }, []);
  // eslint-disable-next-line @next/next/no-img-element -- already the right size, and decoded before it is shown
  return <div ref={host}>{views.map((v) => <img key={v.src} src={v.src} alt="" className={css.view} data-whole={v.whole ? "" : undefined} />)}</div>;
}

export default function StillPlayer() {
  const shot = useSyncExternalStore(scene.subscribe, () => (scene.get().shot === "film" ? "film" : stillFor(scene.get())), () => null);
  return shot === "film" ? <Reel /> : shot ? <View name={shot} /> : null;
}
