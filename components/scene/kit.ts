import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, IcosahedronGeometry, Matrix3, Matrix4, Shape, Sphere, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

/** Small modelling kit: soft, hand-made shapes collected into one vertex-coloured mesh. */

export function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Cheap smooth noise, -1..1. */
export const wobble = (x: number, y: number, z: number) =>
  (Math.sin(x * 1.7 + y * 0.9 + 1.3) * Math.cos(z * 1.3 - y * 1.1) + Math.sin(x * 3.1 - z * 2.3 + 0.7) * 0.5 * Math.cos(y * 2.7 + 2.1)) / 1.5;

export type Paint = Color | ((p: Vector3, n: Vector3, out: Color) => void);
export interface Finish {
  /** 0..1 occlusion, or by local point. */
  ao?: number | ((p: Vector3) => number);
  sway?: number | ((p: Vector3) => number);
  metal?: number; glow?: number; leaf?: number;
  /** The same surface in the second palette, for a bag that is painted twice. */
  alt?: Paint;
}
/** Work that can stop between any two steps, so building the world never holds up a press. */
export type Slices<T = void> = Generator<void, T, void>;

const P = new Vector3(), N = new Vector3(), C = new Color(), NM = new Matrix3();
const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));

/** Collects geometry. Colours are stored sRGB-encoded in bytes and decoded in the shader. */
export class Bag {
  pos: number[] = []; nor: number[] = []; col: number[] = []; mat: number[] = []; idx: number[] = [];
  /** Colours of the second palette, when there is one. */
  alt: number[] | null;
  constructor(alt: number[] | null = null) { this.alt = alt; }

  add(g: BufferGeometry, paint: Paint, m?: Matrix4 | null, f: Finish = {}) { for (const _ of this.pour(g, paint, m, f, Infinity)); return this; }
  /** `add` for large pieces: stops every few hundred corners. */
  *pour(g: BufferGeometry, paint: Paint, m?: Matrix4 | null, f: Finish = {}, every = 300): Slices {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), base = this.pos.length / 3;
    const flip = m ? m.determinant() < 0 : false;
    if (m) NM.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      if (i && i % every === 0) { yield; if (m) NM.getNormalMatrix(m); }
      P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i);
      if (typeof paint === "function") paint(P, N, C); else C.copy(paint);
      const ao = typeof f.ao === "function" ? f.ao(P) : f.ao ?? 1, sway = typeof f.sway === "function" ? f.sway(P) : f.sway ?? 0;
      if (m) { P.applyMatrix4(m); N.applyMatrix3(NM).normalize(); }
      this.pos.push(P.x, P.y, P.z); this.nor.push(N.x, N.y, N.z);
      C.convertLinearToSRGB();
      this.col.push(byte(C.r), byte(C.g), byte(C.b), byte(ao));
      if (this.alt) {
        if (f.alt) { P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); if (typeof f.alt === "function") f.alt(P, N, C); else C.copy(f.alt); C.convertLinearToSRGB(); }
        this.alt.push(byte(C.r), byte(C.g), byte(C.b), byte(ao));
      }
      this.mat.push(byte(sway), byte(f.metal ?? 0), byte(f.glow ?? 0), byte(f.leaf ?? 0));
    }
    const ix = g.getIndex(), count = ix ? ix.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      if (flip) this.idx.push(base + a, base + c, base + b); else this.idx.push(base + a, base + b, base + c);
    }
    g.dispose();
  }
  /** Copies another bag through a matrix; mirrored matrices keep correct winding. */
  stamp(b: Bag, m: Matrix4, col: readonly number[] = b.col) {
    const base = this.pos.length / 3, flip = m.determinant() < 0; NM.getNormalMatrix(m);
    for (let i = 0; i < b.pos.length; i += 3) {
      P.set(b.pos[i]!, b.pos[i + 1]!, b.pos[i + 2]!).applyMatrix4(m); N.set(b.nor[i]!, b.nor[i + 1]!, b.nor[i + 2]!).applyMatrix3(NM).normalize();
      this.pos.push(P.x, P.y, P.z); this.nor.push(N.x, N.y, N.z);
    }
    for (const v of col) this.col.push(v);
    for (const v of b.mat) this.mat.push(v);
    for (let i = 0; i < b.idx.length; i += 3) {
      const a = b.idx[i]! + base, c = b.idx[i + 1]! + base, d = b.idx[i + 2]! + base;
      if (flip) this.idx.push(a, d, c); else this.idx.push(a, c, d);
    }
    return this;
  }
  *bake(): Slices<BufferGeometry> {
    const g = new BufferGeometry(), count = this.pos.length / 3;
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3)); yield;
    /* Four-byte stride keeps drivers on the fast path. */
    const n = new Int8Array(count * 4);
    for (let i = 0, j = 0, k = 0; i < count; i++, j += 3, k += 4) { n[k] = Math.round(this.nor[j]! * 127); n[k + 1] = Math.round(this.nor[j + 1]! * 127); n[k + 2] = Math.round(this.nor[j + 2]! * 127); if (i % 20000 === 19999) yield; }
    g.setAttribute("normal", new BufferAttribute(n, 4, true)); yield;
    g.setAttribute("aCol", new BufferAttribute(new Uint8Array(this.col), 4, true)); yield;
    g.setAttribute("aMat", new BufferAttribute(new Uint8Array(this.mat), 4, true)); yield;
    g.setIndex(new BufferAttribute(new Uint32Array(this.idx), 1)); yield;
    /* Nothing here is culled, so an exact bound would be wasted work. */
    g.boundingSphere = new Sphere(new Vector3(), 100);
    return g;
  }
}

const M = new Matrix4(), R = new Matrix4();
/** A fresh transform: move, then rotate (radians, YXZ), then scale. */
export function at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new Matrix4().makeTranslation(x, y, z);
  if (ry) m.multiply(R.makeRotationY(ry));
  if (rx) m.multiply(R.makeRotationX(rx));
  if (rz) m.multiply(R.makeRotationZ(rz));
  return m.multiply(M.makeScale(sx, sy, sz));
}

export const box = (w: number, h: number, d: number, r = 0.04, seg = 1): BufferGeometry => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Bevelled cut-out with smooth bevels. */
export function cut(shape: Shape, depth: number, bevel = 0.03, curve = 8, seg = 2): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve, steps: 1 });
  g.translate(0, 0, bevel); g.deleteAttribute("uv");
  const c = toCreasedNormals(g, 0.75); g.dispose();
  const m = mergeVertices(c, 1e-4); c.dispose();
  return m;
}
export function poly(points: readonly (readonly [number, number])[]) {
  const s = new Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s;
}
/** Doorway or window outline with a round top; origin at the bottom centre. */
export function arch(w: number, h: number) {
  const s = new Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s;
}

/** Rounds the corners of a turning profile so every edge catches light. */
export function soften(pts: readonly (readonly [number, number])[], r = 0.02, steps = 3): [number, number][] {
  const out: [number, number][] = [];
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1];
    if (!a || !b) { out.push([p[0], p[1]]); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, ka = Math.min(r, la * 0.45) / la, kb = Math.min(r, lb * 0.45) / lb;
    const ax = p[0] + (a[0] - p[0]) * ka, ay = p[1] + (a[1] - p[1]) * ka, bx = p[0] + (b[0] - p[0]) * kb, by = p[1] + (b[1] - p[1]) * kb;
    for (let k = 0; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push([u * u * ax + 2 * u * t * p[0] + t * t * bx, u * u * ay + 2 * u * t * p[1] + t * t * by]); }
  });
  return out;
}
/** Radius multiplier that turns a circle into a softly rounded octagon. */
export function octagon(a: number) {
  let s = 0; for (let i = 0; i < 8; i++) s += Math.pow(Math.max(0, Math.cos(a - (i + 0.5) * Math.PI / 4)), 40);
  return Math.pow(s, -1 / 40);
}
/** Seamless turned shape from a bottom-to-top profile of [radius, height]. */
export function turn(profile: readonly (readonly [number, number])[], seg = 32, shape: (a: number) => number = () => 1): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = profile.length;
  for (let j = 0; j < seg; j++) {
    const a = (j / seg) * Math.PI * 2, k = shape(a);
    for (const [r, y] of profile) pos.push(Math.sin(a) * r * k, y, Math.cos(a) * r * k);
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = ((j + 1) % seg) * n + i;
    if (profile[i]![0] > 1e-5) idx.push(a, b, a + 1);
    if (profile[i + 1]![0] > 1e-5) idx.push(b, b + 1, a + 1);
  }
  return finish(pos, idx);
}
function finish(pos: number[], idx: number[]) {
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A tapering branch, rail or wire. Radii are sampled evenly along the curve. */
export function branch(points: readonly (readonly [number, number, number])[], radii: readonly number[], seg = 12, radial = 7, closed = false): BufferGeometry {
  const c = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal"), f = c.computeFrenetFrames(seg, closed), pos: number[] = [], idx: number[] = [];
  const q = new Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, k = t * (radii.length - 1), a = Math.min(radii.length - 1, Math.floor(k)), b = Math.min(radii.length - 1, a + 1), r = radii[a]! + (radii[b]! - radii[a]!) * (k - a);
    c.getPointAt(t, q); const n = f.normals[i]!, bi = f.binormals[i]!;
    for (let j = 0; j < radial; j++) {
      const an = (j / radial) * Math.PI * 2, x = -Math.cos(an) * r, y = Math.sin(an) * r;
      pos.push(q.x + n.x * x + bi.x * y, q.y + n.y * x + bi.y * y, q.z + n.z * x + bi.z * y);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial); idx.push(a, a + radial, b, b, a + radial, b + radial);
  }
  return finish(pos, idx);
}
/** Hand-pressed clay lump. */
export function lump(r: number, detail = 3, amount = 0.12, freq = 1.4, seed = 0, sx = 1, sy = 1, sz = 1): BufferGeometry {
  const raw = new IcosahedronGeometry(r, detail); raw.deleteAttribute("uv"); raw.deleteAttribute("normal");
  const g = mergeVertices(raw, 1e-4); raw.dispose();
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    P.fromBufferAttribute(p, i); const k = 1 + amount * wobble(P.x * freq / r + seed, P.y * freq / r + seed * 0.7, P.z * freq / r - seed);
    p.setXYZ(i, P.x * k * sx, P.y * k * sy, P.z * k * sz);
  }
  g.computeVertexNormals(); return g;
}
/** Loose triangles or strips given directly. */
export const mesh = finish;
