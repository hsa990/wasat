import type { FeelingId, ParentId } from "@/lib/domain/types";
import { hourFor } from "./shots";
/**
 * One-way channel from the screens to the 3D world. Screens never touch three.js; the world never touches app data
 * beyond this. It keeps React renders and the render loop fully independent.
 */
export type Shot =
  | "film"        // home page: camera follows `progress` 0..1 along the opening film
  | "threshold"   // child start: lantern waits, unlit, in the middle place
  | "story"       // Sara's story, `beat` 0..3
  | "feelings"    // close on the lantern; one light per feeling
  | "support"     // wide: both houses and the counsellor's tree visible, equal
  | "write"       // close and calm, lantern glowing beside the text
  | "review"      // the same, lid up: the lantern waits for the letter
  | "travel"      // lantern flies to `target`; that window lights
  | "waiting"     // quiet wide shot after arrival
  | "held"        // lantern stays safe in the middle, sheltered by the tree
  | "reply"       // dawn: lantern returned with an answer
  | "parent"      // seen from inside/near `target` house, lantern at the window
  | "parentSent"  // lantern leaves the window back to the middle
  | "still";      // no motion: neutral stars (hidden screen)
/**
 * `progress` belongs to the shot. In "film" it may run on to 1.25: from 1 to 1.25 the camera pulls back behind the gate.
 * In "write" it is how much is written, 0..1, and the lantern brightens with it.
 * In "support", `target` is the house or tree being pointed at; null means none of them.
 */
export interface Direction {
  shot: Shot; beat: number; progress: number; feelings: readonly FeelingId[];
  target: ParentId | "counsellor" | null;
  /**
   * Whose evening this is. Each one keeps its own latest time of day, so the sky never steps back while someone moves
   * between their screens, and one parent's dawn says nothing to the other.
   */
  clock: "child" | "parents" | ParentId;
  /** The time of day shown, 0 sunset, 1 night, 2 dawn. Worked out here from the shot and the clock; screens never set it. */
  readonly tod: number;
}
const initial: Direction = { shot: "film", beat: 0, progress: 0, feelings: [], target: null, clock: "child", tod: 0 };
const hours = new Map<Direction["clock"], number>();
let current: Direction = initial;
const subs = new Set<(d: Direction) => void>();
let cutAt = -Infinity;
export const scene = {
  get: () => current,
  /** Merges; unspecified fields keep their value. Safe to call every render: identical values do nothing. */
  direct(next: Partial<Omit<Direction, "tod">>) {
    const merged: { -readonly [K in keyof Direction]: Direction[K] } = { ...current, ...next };
    merged.tod = hourFor(merged.shot, hours.get(merged.clock) ?? 0);
    if (merged.shot !== "film" && merged.shot !== "still") hours.set(merged.clock, merged.tod);
    if ((Object.keys(merged) as (keyof Direction)[]).every((k) => merged[k] === current[k])) return;
    current = merged; subs.forEach((f) => f(current));
  },
  subscribe(f: (d: Direction) => void) { subs.add(f); f(current); return () => { subs.delete(f); }; },
  /** A new visitor on this device: their evening begins at sunset again. */
  newEvening(clock: Direction["clock"]) { hours.delete(clock); },
  /** The next `direct()` that changes the shot is shown at once, with no camera flight. Forgotten after 2 s. */
  cut() { cutAt = performance.now(); },
  /** For the world only: ask once per change of shot. Asking uses the cut up. */
  takeCut(): boolean { const cut = performance.now() - cutAt < 2000; cutAt = -Infinity; return cut; },
};
/** Where the lantern's glass is on screen, in CSS pixels, with the height of its open rim, the lid's lower edge and the width of
 * the opening. `on` is false while no 3D world is running. Written only by the world, read only by screens. */
export const lanternAt = { x: 0, y: 0, rim: 0, lid: 0, width: 0, on: false };
/** Places on the screen where the feelings that are not in the lantern yet wait. The page lays out real buttons and the world puts a
 * light exactly where each one is, so the layout stays the browser's business. `read` gives the middle and radius in CSS pixels. */
export const spots: { read: ((id: FeelingId) => { x: number; y: number; r: number } | null) | null; show: number; hot: FeelingId | null; /** Tell the world the layout changed: with motion off it draws only when asked. */ changed: (() => void) | null } = { read: null, show: 0, hot: null, changed: null };
/** User motion preference: the in-page pause button. The OS setting is read separately. */
let paused = false; const pauseSubs = new Set<() => void>();
export const motion = {
  isPaused: () => paused,
  setPaused(v: boolean) { if (v !== paused) { paused = v; pauseSubs.forEach((f) => f()); } },
  subscribe(f: () => void) { pauseSubs.add(f); return () => { pauseSubs.delete(f); }; },
};
