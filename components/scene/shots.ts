import type { Direction, Shot } from "./bus";

/**
 * Camera and lighting as data. A pose says what must fit in the free part of the screen (half width `w`, half height
 * `h`, in world units) and the engine works out the distance, so both houses stay whole at every window shape.
 * Mum's house is at x < 0 (left of the picture), Dad's at x > 0. Side shots are written for x > 0 and mirrored.
 */
export interface Pose { t: readonly [number, number, number]; yaw: number; pitch: number; fov: number; w: number; h: number }
export interface Look {
  /** 0 dusk, 1 night, 2 dawn; continuous. */
  tod: number;
  /** 0 the lantern is closed, 1 its lid is raised so lights can enter. */
  lid: number;
  /** Warm light in the lantern when no feeling has been chosen. */
  ember: number;
  /** How far the lantern's light reaches. */
  reach: number;
  /** Window brightness of both houses before any message arrives. */
  windows: number;
  figures: 0 | 1;
  /** Close shots: 1 moves both houses out of the picture by the same distance, so no piece of either stands at its edge. */
  aside: 0 | 1;
}
export type Place = "middle" | "mum" | "dad" | "counsellor";

const RAD = Math.PI / 180;
const pose = (t: Pose["t"], yaw: number, pitch: number, fov: number, w: number, h: number): Pose => ({ t, yaw: yaw * RAD, pitch: pitch * RAD, fov, w, h });
const mirror = (p: Pose): Pose => ({ ...p, t: [-p.t[0], p.t[1], p.t[2]], yaw: -p.yaw });

export type Pair = { wide: Pose; narrow: Pose };
const pair = (wide: Pose, narrow: Pose = wide): Pair => ({ wide, narrow });

const POSES = {
  threshold: pair(pose([0, 1.6, 1.3], 0, 7, 27, 2.6, 2.3), pose([0, 1.4, 1.3], 0, 7, 27, 1.85, 1.25)),
  feelings: pair(pose([0, 1.24, 1.5], 0, 7, 24, 1.66, 1.66), pose([0, 0.72, 1.5], 0, 7, 24, 1.25, 2.7)),
  support: pair(pose([0, 3.3, -1.5], 0, 8, 26, 10, 5.6), pose([0, 3.0, -1.5], 0, 8, 26, 9.1, 4.7)),
  write: pair(pose([0, 1.4, 1.4], 0, 6, 27, 1.8, 1.8), pose([0, 1.25, 1.4], 0, 6, 27, 1.7, 1.2)),
  review: pair(pose([0, 1.2, 1.5], 0, 6, 27, 1.45, 1.45), pose([0, 1.15, 1.5], 0, 6, 27, 1.4, 0.98)),
  travel: pair(pose([0, 2.7, -0.6], 0, 9, 27, 8.8, 5), pose([2.5, 3.0, -0.6], 0, 8, 27, 4.7, 4.3)),
  travelTree: pair(pose([0, 2.7, -0.6], 0, 9, 27, 8.8, 5), pose([0, 2.6, -0.6], 0, 8, 27, 4.7, 4.3)),
  waiting: pair(pose([0, 3.6, -1.5], 0, 7, 26, 10, 6), pose([0, 3.1, -1.5], 0, 7, 26, 9.2, 4.8)),
  returned: pair(pose([0, 2.9, -0.6], 0, 9, 27, 9.9, 5), pose([0, 2.7, -0.6], 0, 9, 27, 8.8, 4.3)),
  held: pair(pose([0, 3.7, -1.2], 0, 4, 30, 9.8, 5.2), pose([0, 3.2, -1.2], 0, 4, 30, 4.8, 4.0)),
  reply: pair(pose([0, 3.2, -0.4], 0, 6, 27, 9.8, 4.6), pose([0, 2.0, 0.4], 0, 6, 27, 5.2, 2.6)),
  parent: pair(pose([4.7, 1.85, 0.4], -20, 7, 28, 3.3, 2.9), pose([4.7, 1.7, 0.6], -20, 7, 28, 3.0, 2.2)),
} satisfies Record<string, Pair>;

const STORY: readonly Pair[] = [
  pair(pose([3.5, 1.9, 0.6], -19, 7, 28, 4.5, 2.7), pose([4.3, 1.6, 0.6], -19, 7, 28, 3.0, 2.15)),
  pair(pose([0, 2.7, 0], 0, 9, 27, 9.8, 4.4), pose([0, 1.7, 0.6], 0, 9, 27, 4.6, 2.5)),
  pair(pose([-3.5, 1.9, 0.6], 19, 7, 28, 4.5, 2.7), pose([-4.3, 1.6, 0.6], 19, 7, 28, 3.0, 2.15)),
  pair(pose([0, 2.9, 0], 0, 6, 25, 9.8, 4.2), pose([0, 1.45, 1.2], 0, 7, 27, 2.9, 1.75)),
];

/** Beats at progress 0, .25, .5, .75, 1. It opens wide on the two homes, with sky enough for the word. The film is full screen, so tall phones use a wider lens. The first is also the poster: redraw it when it changes. */
const FILM: readonly Pair[] = [
  pair(pose([0, 6.6, -4], 0, 6, 27, 14, 8.6), pose([0, 8.2, -3], 0, 7, 44, 8.2, 10)),
  pair(pose([0, 2.6, 0], 0, 9, 30, 8.2, 5), pose([0, 3.4, 0], 0, 9, 42, 6.6, 8)),
  pair(pose([0, 0.72, 1.7], 0, 7, 30, 2, 1.5), pose([0, 0.8, 1.6], 0, 7, 34, 1.5, 2.7)),
  pair(pose([0, 2.2, -0.2], 0, 7, 30, 7.4, 4.7), pose([0, 2.6, -0.4], 0, 9, 42, 3.9, 6)),
  pair(pose([0, 2.4, -2], 0, 6, 28, 11, 7), pose([0, 5.6, -2], 0, 6, 44, 7.9, 10)),
];

const look = (l: Partial<Look>): Look => ({ tod: 0.4, lid: 0, ember: 0.8, reach: 1, windows: 0.8, figures: 0, aside: 0, ...l });
/** One evening runs forward through the child's journey: sunset, night, and dawn with the answer. It never turns back (see `hourFor`). */
const LOOKS: Record<Shot, Look> = {
  film: look({}),
  threshold: look({ tod: 0.15, ember: 0, aside: 1 }),
  story: look({ tod: 0.15, ember: 0.12, figures: 1 }),
  feelings: look({ tod: 0.95, lid: 1, ember: 0, aside: 1 }),
  support: look({ tod: 0.95, windows: 0.7 }),
  write: look({ tod: 0.95, lid: 0.55, aside: 1 }),
  review: look({ tod: 0.95, lid: 1, aside: 1 }),
  travel: look({ tod: 0.95, lid: 0, windows: 0.6 }),
  waiting: look({ tod: 0.95, windows: 0.65 }),
  held: look({ tod: 1, reach: 1.9, windows: 0.7 }),
  reply: look({ tod: 2, windows: 0.75 }),
  parent: look({ tod: 0.95, windows: 0.65 }),
  parentSent: look({ tod: 2, windows: 0.75 }),
  still: look({ tod: 1, ember: 0 }),
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const catmull = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Behind the three doors: the family close by, in the upper part of the picture. */
const GATE = pair(pose([0, 0.75, 1.6], 0, 6, 30, 5.4, 3.3), pose([0, -0.9, 1.6], 0, 7, 40, 3.0, 4.7));

/** Writes the film pose for `p` into `out` without allocating. */
export interface MutablePose { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; w: number; h: number }
export function filmPose(p: number, narrow: boolean, out: MutablePose) {
  /* While the lantern visits, the camera's distance holds still, so both houses are framed exactly alike. */
  const q = p < 0.5 ? p : p < 0.66 ? 0.5 + (p - 0.5) * 1.5625 : p < 0.84 ? 0.75 : 0.75 + (p - 0.84) * 1.5625;
  const f = clamp(q) * 4, i = Math.min(3, Math.floor(f)), k = i ? f - i : Math.max(0, (f - 0.2) / 0.8); /* the opening holds still while the first words leave */
  /* Slow near each beat so its line can be read, quicker between them. */
  const t = k + 0.55 * (k * k * (3 - 2 * k) - k);
  const at = (n: number) => { const s = FILM[clamp(n, 0, 4)]!; return narrow ? s.narrow : s.wide; };
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  /* A phone is too narrow to hold both houses and a lantern worth seeing, so there the camera goes along: as far to Mum's side as to Dad's. */
  const j = visit(p); out.x = narrow ? filmSway(p) * 3.1 * smooth(0, 0.14, j) * smooth(1, 0.86, j) : filmSway(p) * 1.5 * smooth(0, 0.14, j) * smooth(1, 0.86, j); out.yaw = filmYaw(p) * (narrow ? 0.55 : 1);
  out.pitch = catmull(a.pitch, b.pitch, c.pitch, d.pitch, t);
  out.fov = catmull(a.fov, b.fov, c.fov, d.fov, t);
  /* Sizes interpolate geometrically: a dolly then feels like constant speed and never overshoots through zero. */
  const g = (x: number, y: number) => Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * (t * t * (3 - 2 * t)));
  out.w = g(b.w, c.w); out.h = g(b.h, c.h);
  /* The target moves in step with the size, so what the camera closes in on (the lantern) never leaves the picture on the way. */
  const u = b.h === c.h ? t * t * (3 - 2 * t) : (out.h - b.h) / (c.h - b.h);
  out.y = b.t[1] + (c.t[1] - b.t[1]) * u; out.z = b.t[2] + (c.t[2] - b.t[2]) * u;
  /* After the film the camera comes down to the three of them, and they stand above the doors. */
  const e = smooth(0, 1, (p - 1) / 0.25); if (e <= 0) return;
  const last = narrow ? GATE.narrow : GATE.wide; out.w *= Math.pow(last.w / out.w, e); out.h *= Math.pow(last.h / out.h, e);
  out.y += (last.t[1] - out.y) * e; out.z += (last.t[2] - out.z) * e; out.pitch += (last.pitch - out.pitch) * e; out.fov += (last.fov - out.fov) * e;
}
/** Where the camera stands on its arc, in degrees. Whatever it gives Mum's side it gives Dad's: the same angle, for as long. */
const ARC: readonly (readonly [number, number])[] = [[0.02, 0], [0.16, 19], [0.2, 19], [0.31, -19], [0.35, -19], [0.5, 0], [0.62, 0], [0.695, 11], [0.72, 11], [0.78, -11], [0.805, -11], [0.9, 0]];
export function filmYaw(p: number) {
  let i = 0; while (i < ARC.length && p > ARC[i]![0]) i++;
  if (!i || i === ARC.length) return 0;
  const [a, x] = ARC[i - 1]!, [b, y] = ARC[i]!; return (x + (y - x) * smooth(a, b, p)) * RAD;
}
/** Beat 4 from 0 to 1: Mum's window at a quarter, Dad's at three quarters. */
export const visit = (p: number) => clamp((p - 0.64) / 0.22);
/** Where the travelling lantern is in beat 4: -1 at Mum's window, 1 at Dad's, 0 in the middle. */
export const filmSway = (p: number) => -Math.sin(visit(p) * Math.PI * 2);
export const filmTod = (p: number) => 0.26 + 0.74 * smooth(0.28, 0.48, p) + smooth(0.86, 0.98, p);
/** Open only while the eight feelings arrive. */
export const filmLid = (p: number) => smooth(0.27, 0.32, p) * (1 - smooth(0.47, 0.53, p));
export const filmEmber = (p: number) => 0.8 - 0.1 * smooth(0.05, 0.2, p) - 0.55 * smooth(0.36, 0.44, p);
/** At dawn the lantern waits above the stone and the child steps into the middle beneath it, as near to one parent as to the other. */
export const filmMeet = (p: number) => smooth(0.865, 0.945, p);
/** The people arrive quickly: a slow fade is a pattern of dots, and reads as a fault. The parents come between two lines of words. */
export const filmChild = (p: number) => smooth(0.06, 0.075, p), filmParents = (p: number) => smooth(0.875, 0.895, p);
/** With motion off the film is five still pictures. */
export const filmStill = (p: number) => Math.min(1, Math.round(p * 4) / 4);
/** Order in which the eight lights enter during beat 3. */
export const filmFeeling = (p: number, i: number) => smooth(0, 0.05, p - 0.32 - i * 0.017);

export function staticPose(d: Direction, narrow: boolean): Pose {
  const pick = (s: Pair) => (narrow ? s.narrow : s.wide);
  switch (d.shot) {
    case "story": return pick(STORY[clamp(Math.round(d.beat), 0, 3)]!);
    case "parent": {
      if (d.target !== "mum" && d.target !== "dad") return pick(POSES.support);
      const p = pick(POSES.parent); return d.target === "dad" ? p : mirror(p);
    }
    case "parentSent": return pick(POSES.returned);
    case "travel": { const p = pick(d.target === "counsellor" || !d.target ? POSES.travelTree : POSES.travel); return d.target === "mum" ? mirror(p) : p; }
    case "film": case "still": return pick(POSES.support);
    default: return pick(POSES[d.shot]);
  }
}
export const lookFor = (s: Shot) => LOOKS[s];
/** These begin a new evening when the last one has already reached its dawn: the sky then runs on through the day to night. */
const BEGINS: readonly Shot[] = ["travel", "held", "parent"];
/** The time of day a shot is seen at by someone whose evening has already come as far as `reached`. */
export function hourFor(s: Shot, reached: number) {
  const own = LOOKS[s].tod;
  return s === "film" || s === "still" || (reached > 1.5 && BEGINS.includes(s)) ? own : Math.max(own, reached);
}
/** The same hour of the clock (sunset 0, night 1, dawn 2, sunset again 3) at or after `now`: the world only ever moves forward to it. */
export const forward = (hour: number, now: number) => hour + 3 * Math.max(0, Math.ceil((now - hour - 0.12) / 3));
export function placeFor(d: Direction): Place {
  return (d.shot === "travel" || d.shot === "waiting" || d.shot === "parent") && d.target ? d.target : "middle";
}
/** Where Sara stands on the way between the houses: 0 at Dad's door, .5 beside the lantern, 1 at Mum's door. */
export const STORY_WALK = [0.1, 0.42, 0.9, 0.58] as const;
