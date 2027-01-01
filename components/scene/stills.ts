import type { Direction } from "./bus";
/** Pictures of the 3D world for browsers that cannot draw it. Made by tests/poster/stills.mjs; a new folder name after every redraw, because browsers keep them for a year. */
export const FOLDER = "/stills/1";
/** The film from progress 0 to 1.25. */
export const FRAMES = 91;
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
