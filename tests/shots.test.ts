import { beforeEach, describe, expect, it } from "vitest";
import type { Shot } from "@/components/scene/bus";
import { scene } from "@/components/scene/bus";
import { filmFeeling, filmLid, filmPose, filmSway, filmTod, forward, hourFor, lookFor, staticPose, type MutablePose } from "@/components/scene/shots";

const pose = (p: number, narrow: boolean) => { const o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 0, w: 0, h: 0 } satisfies MutablePose; filmPose(p, narrow, o); return o; };
const ALL = Array.from({ length: 501 }, (_, i) => i / 400);

describe("equal visits", () => {
  for (const narrow of [false, true]) it(`frames both houses alike, mirrored (${narrow ? "narrow" : "wide"})`, () => {
    const mum = pose(0.695, narrow), dad = pose(0.805, narrow);
    for (const k of ["y", "z", "pitch", "fov", "w", "h"] as const) expect(dad[k]).toBeCloseTo(mum[k], 9);
    for (const k of ["x", "yaw"] as const) expect(dad[k]).toBeCloseTo(-mum[k], 9);
  });
  for (const narrow of [false, true]) it(`sends the lantern to either house in the same picture, mirrored (${narrow ? "narrow" : "wide"})`, () => {
    for (const shot of ["travel", "waiting", "parent", "reply", "write", "review"] as const) {
      const mum = staticPose({ ...scene.get(), shot, target: "mum" }, narrow), dad = staticPose({ ...scene.get(), shot, target: "dad" }, narrow);
      expect(dad, shot).toEqual({ ...mum, t: [expect.closeTo(-mum.t[0], 9), mum.t[1], mum.t[2]], yaw: expect.closeTo(-mum.yaw, 9) });
    }
  });
  it("goes as far to one side as to the other", () => {
    expect(filmSway(0.695)).toBeCloseTo(-1, 9); expect(filmSway(0.805)).toBeCloseTo(1, 9);
    for (const q of [0.02, 0.05, 0.09]) expect(filmSway(0.75 - q)).toBeCloseTo(-filmSway(0.75 + q), 9);
  });
});
describe("one evening, forwards", () => {
  it("never turns back in the film", () => { for (let i = 1; i < ALL.length; i++) expect(filmTod(ALL[i]!)).toBeGreaterThanOrEqual(filmTod(ALL[i - 1]!)); });
  it("never turns back in the child's journey", () => {
    const way: Shot[] = ["threshold", "story", "feelings", "support", "write", "review", "travel", "waiting", "reply"], tods = way.map((s) => lookFor(s).tod);
    for (let i = 1; i < tods.length; i++) expect(tods[i]!, way[i]).toBeGreaterThanOrEqual(tods[i - 1]!);
  });
  it("keeps the hour when the child goes back a screen", () => {
    let hour = 0;
    for (const shot of ["threshold", "story", "feelings", "support", "feelings", "threshold", "story"] as Shot[]) { const next = hourFor(shot, hour); expect(next, shot).toBeGreaterThanOrEqual(hour); hour = next; }
  });
  it("only ever runs the sky onward to an hour", () => {
    for (const now of [0, 0.3, 1, 2, 2.6, 3.4, 7]) for (const hour of [0, 0.6, 1, 2]) {
      const next = forward(hour, now), turns = (next - hour) / 3;
      expect(next).toBeGreaterThanOrEqual(now - 1e-6); expect(next).toBeLessThan(now + 3.001); expect(turns).toBeCloseTo(Math.round(turns), 9);
    }
  });
});
describe("each role has its own clock", () => {
  beforeEach(() => { for (const c of ["child", "parents", "mum", "dad"] as const) scene.newEvening(c); });
  it("does not let one parent see how late it is for the other", () => {
    scene.direct({ clock: "mum", shot: "parentSent", target: "mum" });
    const mum = scene.get().tod;
    scene.direct({ clock: "dad", shot: "support", target: null });
    const dad = scene.get().tod;
    scene.newEvening("dad"); scene.newEvening("mum");
    scene.direct({ clock: "dad", shot: "support", target: null });
    expect(scene.get().tod).toBe(dad); expect(mum).toBeGreaterThan(dad);
  });
  it("starts a fresh evening when asked", () => {
    scene.direct({ clock: "child", shot: "reply", target: "mum" });
    const late = scene.get().tod;
    scene.newEvening("child"); scene.direct({ clock: "child", shot: "threshold", target: null });
    expect(scene.get().tod).toBeLessThan(late);
  });
});
describe("the film", () => {
  it("lets lights in only while the lantern is open", () => {
    for (const p of ALL) for (let i = 0; i < 8; i++) { const w = filmFeeling(p, i); if (w > 0 && w < 0.98) expect(filmLid(p), `light ${i} at ${p}`).toBeGreaterThan(0.7); }
    expect(filmLid(0.25)).toBe(0); expect(filmLid(0.75)).toBe(0);
  });
  it("opens wide at sunset on both homes, straight on, with the lantern closed", () => { expect(filmLid(0)).toBe(0); expect(filmTod(0)).toBeLessThan(0.5); for (const narrow of [false, true]) { expect(pose(0, narrow).x).toBeCloseTo(0, 9); expect(pose(0, narrow).yaw).toBeCloseTo(0, 9); expect(pose(0, narrow).w).toBeGreaterThan(8); } });
  /* Past the end (p > 1) the camera comes down to the family, straight on, and the doors stand over that picture. */
  it("moves the camera without a jump, and ends close to the family, in the middle", () => {
    for (const narrow of [false, true]) { for (let i = 1; i < ALL.length; i++) { const a = pose(ALL[i - 1]!, narrow), b = pose(ALL[i]!, narrow); expect(Math.abs(b.y - a.y)).toBeLessThan(ALL[i]! <= 1 ? 0.2 : 0.4); expect(b.h / a.h).toBeLessThan(1.06); expect(b.h / a.h).toBeGreaterThan(0.94); }
      const end = pose(1.25, narrow); expect(end.h).toBeLessThan(pose(1, narrow).h); expect(end.x).toBeCloseTo(0, 9); expect(end.yaw).toBeCloseTo(0, 9); }
  });
});
