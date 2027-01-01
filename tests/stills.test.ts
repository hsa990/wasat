import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Direction, Shot } from "@/components/scene/bus";
import { FOLDER, FRAMES, SHARP, SHOTS, stillFor } from "@/components/scene/stills";

const file = (path: string) => existsSync(`public${FOLDER}/${path}.webp`);
const shots: Shot[] = ["threshold", "story", "feelings", "support", "write", "review", "travel", "waiting", "held", "reply", "parent", "parentSent"];
const base: Direction = { shot: "support", beat: 0, progress: 0, feelings: [], target: null, clock: "child", tod: 1 };

describe("pictures for browsers without 3D", () => {
  it("has every picture of the film", () => { for (let i = 0; i < FRAMES; i++) for (const size of ["wide", "tall", "narrow"]) for (const kind of ["", SHARP]) expect(file(`film-${size}${kind}/${i}`), `${size}${kind} ${i}`).toBe(true); });
  it("has a picture for everything a screen can ask for", () => {
    for (const shot of shots) for (const target of [null, "mum", "dad", "counsellor"] as const) for (const tod of [0.15, 0.95, 2]) for (const beat of [0, 1, 2, 3]) {
      const name = stillFor({ ...base, shot, target, tod, beat })!;
      for (const size of ["wide", "narrow"]) expect(file(`${size}/${name}`), `${size} ${name}`).toBe(true);
    }
  });
  it("never shows another scene in place of one it has", () => { for (const shot of shots) expect(stillFor({ ...base, shot })!.startsWith(shot) || !(shot in SHOTS), shot).toBe(true); });
  it("leaves the film and the hidden screen alone", () => { expect(stillFor({ ...base, shot: "film" })).toBeNull(); expect(stillFor({ ...base, shot: "still" })).toBeNull(); });
});
