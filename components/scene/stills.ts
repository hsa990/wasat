import type { Direction, Shot } from "./bus";
import { staticPose } from "./shots";
/** Pictures of the 3D world for browsers that cannot draw it. Made by tests/poster/stills.mjs; a new folder name after every redraw, because browsers keep them for a year. */
export const FOLDER = "/stills/3";
/** The film from progress 0 to 1.25. */
export const FRAMES = 91;
/** The same frames at the screen's own resolution: too heavy to play, loaded one at a time where the page comes to rest. */
export const SHARP = "-sharp";
export type Sky = "dusk" | "night" | "dawn";
/** Shots that fill the window; the others leave room for the panel. */
export const WHOLE = new Set(["feelings", "travel"]);
const ALL: readonly Sky[] = ["dusk", "night", "dawn"], LATE: readonly Sky[] = ["night", "dawn"];
/** What is drawn: each shot at every time of day it can be seen at. */
export const SHOTS: Readonly<Record<string, readonly Sky[]>> = {
  threshold: ALL, "story-0": ALL, "story-1": ALL, "story-2": ALL, "story-3": ALL,
  feelings: LATE, support: LATE, write: LATE, review: LATE, waiting: LATE, "waiting-mum": LATE, "waiting-dad": LATE, "waiting-counsellor": LATE,
  "travel-mum": ["night"], "travel-dad": ["night"], "travel-counsellor": ["night"], held: ["night"], "parent-mum": ["night"], "parent-dad": ["night"],
  reply: ["dawn"], parentSent: ["dawn"],
};
/** The file for what the world is asked to show, or null for the film and the plain night sky. */
export function stillFor(d: Direction): string | null {
  if (d.shot === "film" || d.shot === "still") return null;
  const sky: Sky = d.tod > 1.4 ? "dawn" : d.tod > 0.6 ? "night" : "dusk";
  const exact = d.shot === "story" ? `story-${Math.min(3, Math.max(0, Math.round(d.beat)))}` : d.target ? `${d.shot}-${d.target}` : d.shot;
  const name = exact in SHOTS ? exact : d.shot in SHOTS ? d.shot : "support", skies = SHOTS[name]!;
  return `${name}-${skies.includes(sky) ? sky : skies[0]}`;
}
/** The free part of each picture as it was drawn, in its own units (the sizes in tests/poster/stills.mjs). */
const PARTS = { wide: { part: [1310, 1080], whole: [1920, 1080] }, narrow: { part: [390, 300], whole: [390, 844] } } as const;
/** How much of the picture the camera wants on screen for this shot, so it is shown at the size the 3D would choose: see .view in scene.module.css. */
export function needs(name: string) {
  const [shot, more] = name.split("-") as [Shot, string], of = more === "mum" || more === "dad" || more === "counsellor" ? more : null;
  const size = (narrow: boolean) => {
    const p = staticPose({ shot, beat: +more || 0, progress: 0, feelings: [], target: of, clock: "child", tod: 0 }, narrow), [w, h] = PARTS[narrow ? "narrow" : "wide"][WHOLE.has(shot) ? "whole" : "part"];
    const scale = Math.min(w / p.w, h / p.h); return [Math.round(p.w * scale), Math.round(p.h * scale)] as const;
  };
  const [ww, wh] = size(false), [nw, nh] = size(true); return { "--ww": ww, "--wh": wh, "--nw": nw, "--nh": nh } as React.CSSProperties;
}
