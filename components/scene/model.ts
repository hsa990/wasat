import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Matrix4, Path, Shape, ShapeGeometry, Vector3 } from "three";
import { arch, at, Bag, box, branch, cut, lump, mesh, octagon, poly, rng, soften, turn, wobble, type Finish, type Paint, type Slices } from "./kit";

const c = (hex: string) => new Color(hex);
const DEG = Math.PI / 180;

export const HOUSE = { x: 5.5, z: -1.1, yaw: 36 * DEG, s: 1.2 };
export const MIDDLE = { x: 0, z: 1.5, top: 0.43 };
export const LANTERN_SCALE = 0.86;
/** Centre of the glass above the lantern's foot, before scaling. */
export const GLASS_Y = 0.62;
const left = at(-HOUSE.x, 0, HOUSE.z, HOUSE.yaw, 0, 0, HOUSE.s);
const right = new Matrix4().makeScale(-1, 1, 1).multiply(left);
const WINDOW_LOCAL = new Vector3(0.62, 1.18, 1.2);
const windowAt = (m: Matrix4, out: number) => WINDOW_LOCAL.clone().add(new Vector3(0, 0, out)).applyMatrix4(m);
export const WINDOWS = { mum: windowAt(left, 0.06), dad: windowAt(right, 0.06), mumLight: windowAt(left, 0.5), dadLight: windowAt(right, 0.5) };
export const REST = {
  middle: new Vector3(MIDDLE.x, MIDDLE.top, MIDDLE.z),
  mum: new Vector3(-3.05, 0.3, 0.75), dad: new Vector3(3.05, 0.3, 0.75),
  counsellor: new Vector3(0, 0.66, -2.75),
};
export const DOORS = { mum: new Vector3(-5.75, 0.02, 1.75), dad: new Vector3(5.75, 0.02, 1.75) };
export const WALK = new CatmullRomCurve3([[4.75, 1.45], [3.7, 2.45], [2.2, 2.85], [0.9, 3.05], [0, 3.1], [-0.9, 3.05], [-2.2, 2.85], [-3.7, 2.45], [-4.75, 1.45]].map(([x, z]) => new Vector3(x!, 0, z!)));

const sat = (v: number) => Math.min(1, Math.max(0, v));
const step = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ground height: level where people live, rolling away from it. */
export function ground(x: number, z: number) {
  const away = step(5.6, 12, Math.hypot(x / 1.5, z + 0.5));
  let h = away * (0.32 * Math.sin(x * 0.34 + 1) * Math.cos(z * 0.29) + 0.24 * Math.sin(x * 0.17 - z * 0.23 + 2));
  h += 2.6 * Math.exp(-(((x + 15) / 6) ** 2 + ((z + 9) / 6) ** 2)) + 2.3 * Math.exp(-(((x - 16) / 6.5) ** 2 + ((z + 8) / 5) ** 2));
  h += away * 1.5 * step(-6, -20, z) - 1.3 * step(8, 20, z);
  return h;
}

const PATHS: { pts: readonly (readonly [number, number])[]; w: number }[] = [
  { pts: [[-4.75, 1.3], [-3.9, 2.35], [-3.05, 2.5], [-2.52, 2.2]], w: 0.42 },
  { pts: [[4.75, 1.3], [3.9, 2.35], [3.05, 2.5], [2.52, 2.2]], w: 0.42 },
  { pts: [[0, 4.05], [0.25, 5.4], [-0.35, 7.6], [0.5, 11], [-0.7, 16], [0.4, 24], [-0.5, 33], [0.3, 46]], w: 0.5 },
  { pts: [[0, -1.05], [0, -1.8], [0, -2.6]], w: 0.4 },
];
const curves = PATHS.map((p) => new CatmullRomCurve3(p.pts.map(([x, z]) => new Vector3(x, 0, z)), false, "centripetal"));
const trail = curves.flatMap((k, i) => k.getSpacedPoints(i === 2 ? 110 : 16).map((v) => ({ x: v.x, z: v.z, w: PATHS[i]!.w })));
/** Runs for every corner of the ground: a plain loop that skips points too far up or down the path. */
function nearPath(x: number, z: number) {
  let d = 99;
  for (let i = 0; i < trail.length; i++) { const t = trail[i]!, b = z - t.z; if (Math.abs(b) - t.w >= d) continue; const a = x - t.x, q = Math.sqrt(a * a + b * b) - t.w; if (q < d) d = q; }
  return d;
}

const SMALL_TREES: { x: number; z: number; s: number; kind: "round" | "tall" | "palm" }[] = [
  { x: -10.2, z: -4.4, s: 1.15, kind: "round" }, { x: -12.6, z: -6.6, s: 1.3, kind: "tall" }, { x: -8.3, z: -8.2, s: 1.2, kind: "palm" },
  { x: -14.5, z: -4.5, s: 1.25, kind: "round" }, { x: -5.3, z: -10.5, s: 1.1, kind: "tall" }, { x: -17.5, z: -9.5, s: 1.4, kind: "tall" },
  { x: 10.4, z: -3.8, s: 1.2, kind: "round" }, { x: 12.9, z: -7.2, s: 1.35, kind: "round" }, { x: 9.0, z: -7.6, s: 1.3, kind: "tall" },
  { x: 14.6, z: -4.2, s: 1.15, kind: "tall" }, { x: 6.1, z: -11, s: 1.05, kind: "round" }, { x: 18, z: -10, s: 1.35, kind: "palm" },
];
const SHADES: { x: number; z: number; r: number; k: number }[] = [
  { x: 0, z: MIDDLE.z, r: 1.0, k: 0.5 }, { x: 0, z: -5.4, r: 1.6, k: 0.75 }, { x: 0, z: -2.9, r: 1.6, k: 0.45 },
  { x: -3.05, z: 0.75, r: 0.7, k: 0.5 }, { x: 3.05, z: 0.75, r: 0.7, k: 0.5 },
  ...SMALL_TREES.map((t) => ({ x: t.x, z: t.z, r: 0.95 * t.s, k: 0.6 })),
  ...[-1, 1].flatMap((s) => [[-1.1, -0.8], [0, -0.8], [1.1, -0.8], [-1.1, 0.6], [0, 0.6], [1.1, 0.6]].map(([x, z]) => {
    const v = new Vector3(x!, 0, z!).applyMatrix4(left); return { x: v.x * -s, z: v.z, r: 1.55, k: 0.42 };
  })),
];
const shade = (x: number, z: number) => { let k = 1; for (const s of SHADES) { const d = ((x - s.x) ** 2 + (z - s.z) ** 2) / (s.r * s.r); if (d < 5) k *= 1 - s.k * Math.exp(-d * 1.2); } return k; };

function* terrain(bag: Bag): Slices {
  const rings = 72, seg = 108, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, r = t * 13 + Math.pow(t, 4.2) * 78;
    for (let j = 0; j < seg; j++) { const a = ((j + (i % 2) * 0.5) / seg) * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, ground(x, z), z); }
    if (i % 8 === 7) yield;
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg, a = i * seg + j, b = i * seg + k, d = a + seg, e = b + seg;
    if (i % 2) idx.push(a, d, e, a, e, b); else idx.push(a, d, b, b, d, e);
  }
  const lo = c("#3f7f6c"), hi = c("#86b374"), warm = c("#a9b56c"), cool = c("#3d6f78");
  const g = mesh(pos, idx); yield;
  yield* bag.pour(g, (p, _n, o) => {
    const n = wobble(p.x * 0.42, 0, p.z * 0.42), m = wobble(p.x * 1.3 + 4, 1, p.z * 1.3), r = Math.hypot(p.x, p.z);
    o.copy(lo).lerp(hi, sat(0.45 + n * 0.4 + m * 0.14)).lerp(warm, 0.35 * step(9, 2, r)).lerp(cool, 0.55 * step(9, 26, r));
  }, null, { ao: (p) => shade(p.x, p.z) * (0.72 + 0.28 * step(0, 0.45, nearPath(p.x, p.z))) });
}

function* paths(bag: Bag): Slices {
  const sand = c("#d8bf9c"), edge = c("#b79a7c");
  const rows: [number, number][] = [[-1.12, -0.12], [-1, 0.01], [-0.86, 0.05], [-0.4, 0.055], [0.4, 0.055], [0.86, 0.05], [1, 0.01], [1.12, -0.12]];
  for (const [i, k] of curves.entries()) {
    const n = i === 2 ? 170 : 34, w = PATHS[i]!.w, pos: number[] = [], idx: number[] = [], q = new Vector3(), t = new Vector3();
    for (let a = 0; a <= n; a++) {
      k.getPointAt(a / n, q); k.getTangentAt(a / n, t);
      for (const [u, h] of rows) {
        const ww = w * (1 + 0.1 * wobble(a * 0.35, u > 0 ? 3 : 0, i * 2)), x = q.x + -t.z * u * ww, z = q.z + t.x * u * ww;
        /* Far from the houses the ground mesh is coarse, so the path rides a little higher. */
        pos.push(x, ground(x, z) + h + 0.012 * wobble(x * 3, 0, z * 3) + 0.09 * step(14, 26, z), z);
      }
    }
    for (let a = 0; a < n; a++) for (let b = 0; b < rows.length - 1; b++) { const o = a * rows.length + b; idx.push(o, o + 1, o + rows.length, o + 1, o + rows.length + 1, o + rows.length); }
    const g = mesh(pos, idx), up = g.getAttribute("normal");
    if (up.getY(3) < 0) { const ix = g.getIndex()!; for (let a = 0; a < ix.count; a += 3) { const b = ix.getX(a + 1); ix.setX(a + 1, ix.getX(a + 2)); ix.setX(a + 2, b); } g.computeVertexNormals(); }
    yield; yield* bag.pour(g, (p, nn, o) => { o.copy(edge).lerp(sand, sat(nn.y * 1.6 - 0.7)); o.multiplyScalar(0.94 + 0.09 * wobble(p.x * 2, 0, p.z * 2)); }, null, { ao: (p) => 0.35 + 0.65 * shade(p.x, p.z) });
  }
}

/** The middle: three rings of hand-cut stones around a low plinth. */
function* clearing(bag: Bag): Slices {
  const r = rng(7), tones = [c("#e6d2b2"), c("#dcc5a4"), c("#cfb596"), c("#ead9bf")], bed = c("#a8917f");
  bag.add(turn(soften([[2.72, -0.1], [2.64, 0.035], [0, 0.035]], 0.05), 56), bed, at(0, 0, MIDDLE.z), { ao: 0.85 });
  for (const [r0, r1, n, turnBy] of [[0.86, 1.38, 11, 0.1], [1.42, 1.98, 17, 0.25], [2.02, 2.62, 24, 0]] as const) {
    for (let i = 0; i < n; i++) {
      const g = 0.02 / ((r0 + r1) / 2), a0 = (i / n) * Math.PI * 2 + turnBy + g, a1 = ((i + 1) / n) * Math.PI * 2 + turnBy - g;
      const s = new Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath();
      const tone = tones[Math.floor(r() * 4)]!.clone().multiplyScalar(0.9 + r() * 0.14);
      bag.add(cut(s, 0.12, 0.022, 3, 1), tone, at(0, -0.045 + r() * 0.022, MIDDLE.z, 0, -Math.PI / 2, 0), { ao: (p) => 0.6 + 0.4 * step(0.03, 0.11, p.z) }); yield;
    }
  }
  const stone = c("#dfcdb4"), low = c("#c3ab95");
  bag.add(turn(soften([[0.8, 0], [0.8, 0.13], [0.74, 0.17], [0.62, 0.18], [0.6, 0.3], [0.64, 0.34], [0.64, 0.4], [0.58, 0.43], [0, 0.43]], 0.025), 48, (a) => 0.35 + 0.65 * octagon(a)),
    (p, _n, o) => { o.copy(low).lerp(stone, sat(p.y * 3)); }, at(0, 0, MIDDLE.z), { ao: (p) => 0.55 + 0.45 * step(0, 0.3, p.y) });
  const rs = rng(3), rock = c("#b9a79c");
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rs() * 0.08, d = 2.86 + rs() * 0.1, x = Math.sin(a) * d, z = MIDDLE.z + Math.cos(a) * d;
    if (nearPath(x, z) < 0.12) continue;
    bag.add(lump(0.13 + rs() * 0.06, 1, 0.2, 1.3, i), rock.clone().multiplyScalar(0.85 + rs() * 0.25), at(x, ground(x, z) + 0.04, z, rs() * 6, 0, 0, 1.15, 0.72, 1), { ao: (p) => 0.55 + 0.45 * step(-0.08, 0.06, p.y) }); if (i % 4 === 3) yield;
  }
}

interface HouseColours { wall: string; wallLow: string; roof: string; roofAlt: string; door: string }
const MUM: HouseColours = { wall: "#a6cffb", wallLow: "#86b6f2", roof: "#4b8ade", roofAlt: "#64a4f2", door: "#3868a8" };
const DAD: HouseColours = { wall: "#ffc2ad", wallLow: "#ffa690", roof: "#f0705a", roofAlt: "#ff927c", door: "#b04e42" };

const inks = (k: HouseColours) => ({ wall: c(k.wall), wallLow: c(k.wallLow), roof: c(k.roof), roofAlt: c(k.roofAlt), door: c(k.door) });
/** One house, built once and painted twice (`col` for Mum, `alt` for Dad), so the two can differ in nothing but the paint. */
function* house(): Slices<Bag> {
  const b = new Bag([]), r = rng(21), cream = c("#fbeed6"), creamLow = c("#e3cfb2"), A = inks(MUM), B = inks(DAD);
  const two = (g: BufferGeometry, paint: (k: typeof A) => Paint, m?: Matrix4 | null, f: Finish = {}) => b.add(g, paint(A), m, { ...f, alt: paint(B) });
  const under = (p: Vector3) => 0.58 + 0.42 * step(0, 0.7, p.y);
  const body = cut(poly([[-1.45, 0], [1.45, 0], [1.45, 1.95], [0, 3.45], [-1.45, 1.95]]), 2.4, 0.05); body.translate(0, 0, -1.2);
  two(body, (k) => (p, _n, o) => { o.copy(k.wallLow).lerp(k.wall, step(0.1, 1.5, p.y)); }, null, { ao: (p) => under(p) * (1 - 0.35 * step(0.5, 0.05, (3.45 - Math.abs(p.x) * 1.034 - p.y) * 0.7)) });
  const base = box(3.06, 0.24, 2.56, 0.06); base.translate(0, 0.1, 0); b.add(base, creamLow, null, { ao: 0.75 });

  const chevron = cut(poly([[0, 3.45], [1.714, 1.677], [1.829, 1.788], [0, 3.68], [-1.829, 1.788], [-1.714, 1.677]]), 3.0, 0.03); chevron.translate(0, 0, -1.5); two(chevron, (k) => k.roof, null, { ao: 0.62 }); yield;
  const board = cut(poly([[0, 3.27], [1.64, 1.575], [1.86, 1.79], [0, 3.72], [-1.86, 1.79], [-1.64, 1.575]]), 0.1, 0.03);
  for (const z of [1.47, -1.57]) { const g = board.clone(); g.translate(0, 0, z); b.add(g, cream); }
  const tile = new Shape(); tile.moveTo(-0.19, 0.46); tile.lineTo(-0.19, 0.12); tile.quadraticCurveTo(-0.19, 0, 0, 0); tile.quadraticCurveTo(0.19, 0, 0.19, 0.12); tile.lineTo(0.19, 0.46); tile.closePath();
  const tg = cut(tile, 0.06, 0.018, 2, 1);
  for (const side of [1, -1]) for (let row = 0; row < 7; row++) for (let i = 0; i < 8; i++) {
    const z = -1.38 + i * 0.394 + (row % 2) * 0.0, s = -0.05 + row * 0.365, dx = 0.695 * side, off = row % 2 ? 0.197 : 0;
    if (z + off > 1.42) continue;
    const Y = new Vector3(-dx, 0.719, 0), Z = new Vector3(0.719 * side, 0.695, 0), X = new Vector3().crossVectors(Y, Z);
    const m = new Matrix4().makeBasis(X, Y, Z).setPosition(1.829 * side - dx * s + Z.x * 0.02, 1.788 + 0.719 * s + Z.y * 0.02, z + off);
    m.multiply(at(0, 0, 0, 0, 0.075 + (r() - 0.5) * 0.03, (r() - 0.5) * 0.05));
    const t = r(), s1 = 0.92 + r() * 0.16; if (i % 4 === 3) yield;
    two(tg, (k) => k.roof.clone().lerp(k.roofAlt, t).multiplyScalar(s1), m, { ao: (p) => 0.62 + 0.38 * step(0.44, 0.2, p.y) });
  }
  yield;
  for (let i = 0; i < 7; i++) { const t = 0.4 + r() * 0.5; two(box(0.27, 0.15, 0.46, 0.065, 1), (k) => k.roof.clone().lerp(k.roofAlt, t), at(0, 3.735, -1.29 + i * 0.43, 0, (r() - 0.5) * 0.04, 0)); }
  yield;

  const chimney = box(0.44, 1.25, 0.44, 0.05); chimney.translate(-0.85, 3.05, -0.35); b.add(chimney, (p, _n, o) => { o.copy(creamLow).lerp(cream, step(2.6, 3.6, p.y)); });
  two(box(0.58, 0.14, 0.58, 0.05), (k) => k.door, at(-0.85, 3.7, -0.35)); b.add(box(0.3, 0.14, 0.3, 0.05), creamLow, at(-0.85, 3.8, -0.35), { ao: 0.7 });

  const ring = (w: number, h: number, t: number, d: number) => { const s = arch(w + t * 2, h + t * 2), hole = arch(w, h), pts = hole.getPoints(20).map((p) => p.clone().setY(p.y + t)); s.holes.push(new Path(pts)); return cut(s, d, 0.02, 18, 1); };
  const wx = WINDOW_LOCAL.x, wy = 0.62;
  yield; b.add(ring(0.84, 1.04, 0.1, 0.14), cream, at(wx, wy - 0.1, 1.17)); yield;
  b.add(box(0.045, 1.0, 0.06, 0.018, 1), cream, at(wx, wy + 0.5, 1.24)); b.add(box(0.84, 0.045, 0.06, 0.018, 1), cream, at(wx, wy + 0.52, 1.24));
  b.add(box(1.2, 0.09, 0.26, 0.035), cream, at(wx, wy - 0.05, 1.29));
  two(box(1.02, 0.2, 0.2, 0.04), (k) => k.door, at(wx, wy - 0.22, 1.31), { ao: 0.85 });
  const herb = c("#6fa86d"), bloom = c("#fff3dc");
  for (let i = 0; i < 9; i++) {
    const x = wx - 0.42 + i * 0.105 + (r() - 0.5) * 0.03;
    b.add(lump(0.075 + r() * 0.025, 1, 0.2, 1.5, i), herb.clone().multiplyScalar(0.8 + r() * 0.4), at(x, wy - 0.11 + r() * 0.03, 1.33 + r() * 0.05));
    if (i % 2 === 0) b.add(lump(0.035, 1, 0.05), bloom, at(x + 0.03, wy - 0.03 + r() * 0.03, 1.39));
  }
  const dx = -0.66;
  yield; b.add(ring(0.72, 1.3, 0.1, 0.12), cream, at(dx, -0.02, 1.17)); yield;
  two(cut(arch(0.74, 1.36), 0.09, 0.02, 10, 1), (k) => k.door, at(dx, 0.06, 1.16), { ao: (p) => 0.7 + 0.3 * step(0, 0.6, p.y) });
  for (const x of [-0.18, 0, 0.18]) two(box(0.018, 1.12, 0.012, 0.004, 1), (k) => k.door.clone().multiplyScalar(0.55), at(dx + x, 0.66, 1.252));
  b.add(lump(0.042, 2, 0), c("#ffd98a"), at(dx + 0.24, 0.72, 1.29), { metal: 0.8 });
  b.add(box(1.12, 0.16, 0.56, 0.05), cream, at(dx, 0.06, 1.5), { ao: 0.88 }); b.add(box(1.36, 0.1, 0.42, 0.045), creamLow, at(dx, 0.03, 1.88), { ao: 0.88 });

  const round = (R: number, t: number) => { const s = new Shape(); s.absarc(0, 0, R + t, 0, Math.PI * 2, false); const h = new Path(); h.absarc(0, 0, R, 0, Math.PI * 2, true); s.holes.push(h); return cut(s, 0.12, 0.02, 12, 1); };
  yield; b.add(round(0.25, 0.075), cream, at(0, 2.42, 1.17)); yield; b.add(box(0.036, 0.5, 0.05, 0.014, 1), cream, at(0, 2.42, 1.23)); b.add(box(0.5, 0.036, 0.05, 0.014, 1), cream, at(0, 2.42, 1.23));
  b.add(ring(0.56, 0.72, 0.08, 0.12), cream, at(-1.42, 0.82, 0.05, -Math.PI / 2)); b.add(box(0.05, 0.7, 0.04, 0.014, 1), cream, at(-1.48, 1.2, 0.05)); b.add(box(0.05, 0.04, 0.56, 0.014, 1), cream, at(-1.48, 1.22, 0.05));
  b.add(box(0.2, 0.07, 0.78, 0.03), cream, at(-1.53, 0.86, 0.05));
  return b;
}
/** Lit panes for both houses: position, uv, side (0 mum, 1 dad), kind (0 main, 1 small). */
function panes() {
  const pos: number[] = [], uv: number[] = [], info: number[] = [], idx: number[] = [], v = new Vector3();
  const put = (g: BufferGeometry, m: Matrix4, side: number, kind: number, w: number, h: number, y0: number) => {
    const p = g.getAttribute("position"), ix = g.getIndex()!, base = pos.length / 3, flip = m.determinant() < 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); uv.push(v.x / w + 0.5, (v.y - y0) / h); v.applyMatrix4(m); pos.push(v.x, v.y, v.z); info.push(side, kind); }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), d = ix.getX(i + 2); if (flip) idx.push(base + a, base + d, base + b); else idx.push(base + a, base + b, base + d); }
    g.dispose();
  };
  const disc = () => { const s = new Shape(); s.absarc(0, 0, 0.27, 0, Math.PI * 2, false); return new ShapeGeometry(s, 20); };
  [left, right].forEach((m, side) => {
    put(new ShapeGeometry(arch(0.86, 1.06), 14), m.clone().multiply(at(WINDOW_LOCAL.x, 0.61, 1.215)), side, 0, 0.86, 1.06, 0);
    put(disc(), m.clone().multiply(at(0, 2.42, 1.215)), side, 1, 0.54, 0.54, -0.27);
    put(new ShapeGeometry(arch(0.58, 0.74), 10), m.clone().multiply(at(-1.465, 0.89, 0.05, -Math.PI / 2)), side, 1, 0.58, 0.74, 0);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute("aInfo", new BufferAttribute(new Float32Array(info), 2)); g.setIndex(idx); return g;
}

const leafA = new Vector3(), leafB = new Vector3(), leafN = new Vector3();
/** Folded paper leaves scattered over a lump, lit as one soft mass. */
function* leaves(bag: Bag, r: () => number, centre: Vector3, rad: Vector3, count: number, size: number, dark: Color, light: Color, low: number, high: number): Slices {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], tint: Color[] = [], d = new Vector3();
  for (let i = 0; i < count; i++) {
    if (i % 200 === 199) yield;
    do d.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (d.lengthSq() > 1 || d.lengthSq() < 0.01);
    d.normalize(); if (d.y < -0.75) d.y *= -0.4;
    const k = 0.99 + r() * 0.11, x = centre.x + d.x * rad.x * k, y = centre.y + d.y * rad.y * k, z = centre.z + d.z * rad.z * k, s = size * (0.7 + r() * 0.6);
    leafN.set(d.x / rad.x, d.y / rad.y, d.z / rad.z).normalize();
    leafA.set(r() - 0.5, r() - 0.75, r() - 0.5).addScaledVector(leafN, 0.35).normalize(); leafB.crossVectors(leafA, leafN).normalize();
    const lift = leafN.clone().multiplyScalar(s * 0.22), base = pos.length / 3, w = s * 0.3;
    pos.push(x, y, z, x + leafA.x * s * 0.5 + leafB.x * w + lift.x, y + leafA.y * s * 0.5 + leafB.y * w + lift.y, z + leafA.z * s * 0.5 + leafB.z * w + lift.z,
      x + leafA.x * s, y + leafA.y * s, z + leafA.z * s, x + leafA.x * s * 0.5 - leafB.x * w + lift.x, y + leafA.y * s * 0.5 - leafB.y * w + lift.y, z + leafA.z * s * 0.5 - leafB.z * w + lift.z);
    for (const j of [0, 0.35, 0, -0.35]) nor.push(leafN.x + leafB.x * j, leafN.y + leafB.y * j + 0.12, leafN.z + leafB.z * j);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    const t = dark.clone().lerp(light, sat(step(low, high, y) * 0.75 + r() * 0.3)); tint.push(t);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); yield;
  let i = 0; yield* bag.pour(g, (_p, _n, o) => { o.copy(tint[Math.floor(i++ / 4)]!); }, null, { ao: (p) => 0.62 + 0.38 * step(low - 0.4, high, p.y), sway: 0.55, leaf: 1 }, 800);
}

function* bigTree(bag: Bag): Slices {
  const bark = c("#8b6857"), barkLow = c("#5f4a4c"), wood: Paint = (p, n, o) => { o.copy(barkLow).lerp(bark, sat(0.35 + p.y * 0.12 + n.x * 0.15 + 0.2 * wobble(p.x * 7, p.y * 1.2, p.z * 7))); };
  const f: Finish = { ao: (p) => (0.5 + 0.5 * step(0, 0.9, p.y)) * (1 - 0.35 * step(3, 5, p.y)) };
  const z = -5.4;
  bag.add(branch([[0.05, -0.2, z], [-0.08, 0.9, z], [0.1, 2.2, z + 0.05], [-0.02, 3.6, z], [0.1, 5.4, z]], [0.95, 0.6, 0.5, 0.46, 0.42, 0.34, 0.16], 22, 14), wood, null, f); yield;
  for (const [x, zz, a] of [[-1.15, 0.5, 0], [1.1, 0.55, 1], [0.35, 1.15, 2], [-0.6, -0.9, 3], [0.9, -0.7, 4]] as const) bag.add(branch([[x * 0.22, 0.55, z + zz * 0.22], [x * 0.6, 0.14, z + zz * 0.6], [x * 1.25, -0.12, z + zz * 1.25 + a * 0.02]], [0.3, 0.2, 0.08], 8, 8), wood, null, f);
  yield;
  for (const p of [[[-0.02, 2.7, z], [-1.0, 3.9, z + 0.2], [-2.5, 5.0, z + 0.3]], [[0.05, 2.9, z], [1.1, 4.0, z + 0.25], [2.6, 5.1, z + 0.2]], [[0.05, 3.4, z], [0.5, 4.5, z + 0.8], [0.9, 5.3, z + 1.3]], [[0, 3.2, z], [-0.55, 4.3, z + 0.7], [-1.1, 5.1, z + 1.2]]] as const) bag.add(branch(p, [0.26, 0.17, 0.09], 10, 8), wood, null, f);
  yield;
  const r = rng(11), dark = c("#4a8a63"), light = c("#a9cf7f"), inner = c("#3c7558");
  const crown: [number, number, number, number][] = [[0, 6.7, -5.7, 1.95], [-2.2, 6.05, -5.4, 1.65], [2.3, 6.15, -5.3, 1.6], [-3.75, 5.2, -5.1, 1.2], [3.85, 5.3, -5.2, 1.2], [-1.25, 5.5, -4.2, 1.3], [1.4, 5.6, -4.1, 1.25], [0.1, 5.3, -6.9, 1.5], [-0.75, 7.75, -5.6, 1.25], [1.2, 7.45, -5.8, 1.35]];
  for (const [i, [x, y, zz, s]] of crown.entries()) {
    const core = lump(s * 0.99, 4, 0.08, 1.7, i * 1.7, 1, 0.8, 1); yield;
    yield* bag.pour(core, (p, _n, o) => { o.copy(inner).lerp(light, 0.62 * sat(0.42 + p.y / s * 0.6)); }, at(x, y, zz), { ao: (p) => 0.58 + 0.4 * sat(0.5 + p.y / s * 0.6), sway: 0.45, leaf: 1 });
    yield; yield* leaves(bag, r, new Vector3(x, y, zz), new Vector3(s, s * 0.8, s), Math.round(340 * s * s), 0.28, dark, light, 4.6, 8.2); yield;
  }
}
/** A curved bench facing the clearing. */
function* bench(bag: Bag): Slices {
  const wood = c("#c9925f"), dark = c("#7a5648"), R = 4.6, zc = -2.75 + R;
  const slab = (r0: number, r1: number, half: number, h: number) => { const s = new Shape(); s.absarc(0, 0, r1, Math.PI / 2 - half, Math.PI / 2 + half, false); s.absarc(0, 0, r0, Math.PI / 2 + half, Math.PI / 2 - half, true); s.closePath(); return cut(s, h, 0.025, 8, 1); };
  for (let i = 0; i < 3; i++) bag.add(slab(R - 0.36 + i * 0.25, R - 0.13 + i * 0.25, 0.36, 0.09), wood.clone().multiplyScalar(0.94 + i * 0.05), at(0, 0.57, zc, 0, -Math.PI / 2));
  yield;
  for (let i = 0; i < 2; i++) bag.add(slab(R + 0.42, R + 0.5, 0.36, 0.2), wood.clone().multiplyScalar(0.9 + i * 0.08), at(0, 0.8 + i * 0.26, zc, 0, -Math.PI / 2));
  yield;
  for (const a of [-0.31, -0.11, 0.11, 0.31]) for (const [d, h] of [[R - 0.22, 0.58], [R + 0.44, 1.24]] as const) bag.add(box(0.13, h, 0.11, 0.035), dark, at(Math.sin(a) * d, h / 2, zc - Math.cos(a) * d, -a), { ao: (p) => 0.6 + 0.4 * step(-h / 2, 0, p.y) });
}

function* smallTrees(bag: Bag): Slices {
  const r = rng(5), bark = c("#7d6158"), dark = c("#3f7f68"), light = c("#94c088"), blue = c("#5b9a86");
  for (const [i, t] of SMALL_TREES.entries()) {
    yield;
    const y = ground(t.x, t.z), s = t.s, V = (x: number, yy: number, z: number) => [t.x + x * s, y + yy * s, t.z + z * s] as const;
    if (t.kind === "round") {
      bag.add(branch([V(0, -0.1, 0), V(0.06, 0.8, 0), V(-0.04, 1.9, 0)], [0.19 * s, 0.12 * s, 0.1 * s], 8, 8), bark, null, { ao: 0.75 });
      for (const [x, yy, z, q] of [[0, 2.45, 0, 0.95], [-0.62, 2.0, 0.15, 0.62], [0.6, 2.1, 0.1, 0.66]] as const) {
        const p = V(x, yy, z); bag.add(lump(q * s, 3, 0.1, 1.6, i + x, 1, 0.86, 1), (q0, _n, o) => { o.copy(dark).lerp(light, 0.6 * sat(0.4 + q0.y / (q * s) * 0.5)); }, at(p[0], p[1], p[2]), { ao: 0.82, sway: 0.45, leaf: 1 });
        yield; yield* leaves(bag, r, new Vector3(...p), new Vector3(q * s, q * s * 0.86, q * s), Math.round(230 * q * q * s), 0.23, dark.clone().lerp(light, 0.2), light, y + 1.5 * s, y + 3.3 * s);
      }
    } else if (t.kind === "tall") {
      bag.add(branch([V(0, -0.1, 0), V(0, 0.7, 0)], [0.13 * s, 0.11 * s], 4, 7), bark, null, { ao: 0.7 });
      const g = turn(soften([[0, 0.45], [0.42, 0.55], [0.6, 1.1], [0.56, 1.8], [0.4, 2.7], [0.2, 3.5], [0, 3.95]], 0.3, 4), 20, (a) => 1 + 0.05 * Math.sin(a * 5 + i));
      bag.add(g, (p, _n, o) => { o.copy(dark).lerp(blue, step(0.5, 3.6, p.y)); }, at(t.x, y, t.z, i, 0, 0, s), { ao: (p) => 0.55 + 0.45 * step(0.4, 2, p.y), sway: (p) => 0.6 * step(0.4, 3.8, p.y), leaf: 1 });
      yield; yield* leaves(bag, r, new Vector3(...V(0, 1.9, 0)), new Vector3(0.53 * s, 1.55 * s, 0.53 * s), 130, 0.2, dark, blue, y + 0.6 * s, y + 3.9 * s);
    } else {
      const lean = i % 2 ? 0.35 : -0.35;
      bag.add(branch([V(0, -0.1, 0), V(lean * 0.5, 1.4, 0), V(lean * 0.7, 2.8, 0), V(lean, 4.1, 0)], [0.24 * s, 0.16 * s, 0.14 * s, 0.15 * s, 0.17 * s], 16, 9), (p, _n, o) => { o.copy(bark).multiplyScalar(0.8 + 0.3 * Math.abs(Math.sin(p.y * 9))); }, null, { ao: 0.8 });
      const pos: number[] = [], idx: number[] = [], [hx, hy, hz] = V(lean, 4.15, 0);
      for (let q = 0; q < 13; q++) {
        const a = (q / 13) * Math.PI * 2 + r() * 0.3, up = q % 2 ? 0.95 : 0.35, len = (1.75 + r() * 0.3) * s, dx = Math.sin(a), dz = Math.cos(a);
        const rib = (u: number, o: number, drop: number) => [hx + dx * len * u + dz * o, hy + (up * u - 1.45 * u * u) * s - drop, hz + dz * len * u - dx * o] as const;
        for (let e = 0; e < 11; e++) for (const side of [-1, 1]) {
          const u = 0.08 + e * 0.082, w = 0.4 * s * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.8)), b = pos.length / 3;
          pos.push(...rib(u, 0, 0), ...rib(u + 0.085, 0, 0), ...rib(u + 0.17, side * w, 0.12 * s)); if (side > 0) idx.push(b, b + 1, b + 2); else idx.push(b, b + 2, b + 1);
        }
      }
      const g = mesh(pos, idx), n = g.getAttribute("normal"); for (let q = 0; q < n.count; q++) n.setXYZ(q, n.getX(q) * 0.5, Math.abs(n.getY(q)) + 0.4, n.getZ(q) * 0.5);
      bag.add(g, (p, _n, o) => { o.copy(dark).lerp(light, sat(0.3 + (p.y - hy) * 0.5)); }, null, { ao: 0.9, sway: 0.7, leaf: 1 });
    }
  }
}

function* fence(bag: Bag): Slices {
  const white = c("#f3e4ca"), low = c("#cdb79d");
  const picket = new Shape(); picket.moveTo(-0.07, 0); picket.lineTo(0.07, 0); picket.lineTo(0.07, 0.56); picket.quadraticCurveTo(0.06, 0.64, 0, 0.7); picket.quadraticCurveTo(-0.06, 0.64, -0.07, 0.56); picket.closePath();
  const g = cut(picket, 0.06, 0.016, 2, 1), r = rng(9);
  const k = new CatmullRomCurve3([[-9.6, -1.4], [-9.2, 1.4], [-7.6, 3.9], [-5.2, 5.2], [-2.6, 5.7]].map(([x, z]) => new Vector3(x!, 0, z!)), false, "centripetal");
  const n = 26, q = new Vector3(), t = new Vector3(), one = new Bag(), rail: [number, number, number][][] = [[], []];
  for (let i = 0; i <= n; i++) {
    k.getPointAt(i / n, q); k.getTangentAt(i / n, t); const y = 0, a = Math.atan2(-t.z, t.x);
    one.add(g, (p, _n, o) => { o.copy(low).lerp(white, step(0, 0.35, p.y)); }, at(q.x, y - 0.03 + r() * 0.03, q.z, a, 0, (r() - 0.5) * 0.07), { ao: (p) => 0.5 + 0.5 * step(0, 0.35, p.y) });
    if (i % 3 === 2) yield;
    rail[0]!.push([q.x + t.z * 0.03, y + 0.2, q.z - t.x * 0.03]); rail[1]!.push([q.x + t.z * 0.03, y + 0.44, q.z - t.x * 0.03]);
  }
  for (const line of rail) one.add(branch(line, [0.032, 0.032], 40, 6), low);
  yield; bag.stamp(one, new Matrix4()); yield; bag.stamp(one, new Matrix4().makeScale(-1, 1, 1));
}
/** Low stones where the lantern can rest in front of each window. */
function landings(bag: Bag) {
  for (const p of [REST.mum, REST.dad]) bag.add(turn(soften([[0.6, -0.05], [0.6, 0.18], [0.54, 0.26], [0.5, 0.3], [0, 0.3]], 0.05), 40), (q, _n, o) => { o.set("#c3ab95").lerp(c("#dfcdb4"), sat(q.y * 4)); }, at(p.x, 0, p.z), { ao: (q) => 0.55 + 0.45 * step(0, 0.26, q.y) });
}

function* meadow(bag: Bag): Slices {
  const r = rng(17), pos: number[] = [], nor: number[] = [], idx: number[] = [], tint: Color[] = [], tip: number[] = [];
  const dark = c("#3d7a63"), light = c("#a3c379");
  const free = (x: number, z: number) => nearPath(x, z) > 0.12 && Math.hypot(x, z - MIDDLE.z) > 3.05 && Math.hypot((Math.abs(x) - HOUSE.x), z - HOUSE.z) > 2.5 && Math.hypot(Math.abs(x) - 3.05, z - 0.75) > 0.7 && !(Math.abs(x) < 2.2 && z < -2 && z > -3.6);
  const tuft = (x: number, z: number, s: number) => {
    const y = ground(x, z), n = 5 + Math.floor(r() * 3), tone = dark.clone().lerp(light, r());
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, lean = 0.1 + r() * 0.24, h = s * (0.6 + r() * 0.5), w = s * 0.075, bx = x + Math.sin(a) * 0.05 * s, bz = z + Math.cos(a) * 0.05 * s, dx = Math.sin(a), dz = Math.cos(a), b = pos.length / 3;
      const px = -0.8 * dz - 0.2, pz = dx * 0.8;
      pos.push(bx - px * w, y - 0.03, bz - pz * w, bx + px * w, y - 0.03, bz + pz * w, bx - px * w * 0.8 + dx * lean * h * 0.35, y + h * 0.6, bz - pz * w * 0.8 + dz * lean * h * 0.35, bx + px * w * 0.8 + dx * lean * h * 0.35, y + h * 0.6, bz + pz * w * 0.8 + dz * lean * h * 0.35, bx + dx * lean * h * 1.3, y + h, bz + dz * lean * h * 1.3);
      for (let q = 0; q < 5; q++) { nor.push(dx * 0.3, 0.9, dz * 0.3 + 0.25); tint.push(tone); }
      tip.push(0, 0, 0.5, 0.5, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
    }
  };
  for (let i = 0; i < 88; i++) {
    const a = r() * 6.28, d = 3 + Math.pow(r(), 0.85) * 12, cx = Math.sin(a) * d * 1.25, cz = 1 + Math.cos(a) * d, big = 0.8 + r() * 0.5; if (i % 10 === 9) yield;
    for (let q = 0; q < 5; q++) { const x = cx + (r() - 0.5) * 0.8, z = cz + (r() - 0.5) * 0.6; if (free(x, z)) tuft(x, z, (0.17 + r() * 0.17) * big); }
  }
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, cx = s * (2.2 + r() * 7.5), cz = 6.5 + r() * 4.5; for (let q = 0; q < 6; q++) { const x = cx + (r() - 0.5) * 0.7, z = cz + (r() - 0.5) * 0.5; if (free(x, z)) tuft(x, z, 0.24 + r() * 0.26); } }
  for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, cz = 10.5 + (i / 30) * 13, cx = s * (1.3 + r() * 5); for (let q = 0; q < 5; q++) { const x = cx + (r() - 0.5) * 0.8, z = cz + (r() - 0.5) * 0.7; if (free(x, z)) tuft(x, z, 0.24 + r() * 0.24); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx);
  yield; let i = 0, j = 0, k = 0;
  yield* bag.pour(g, (_p, _n, o) => { o.copy(tint[i]!).multiplyScalar(0.7 + 0.4 * tip[i]!); i++; }, null, { ao: () => 0.6 + 0.4 * tip[j++]!, sway: () => tip[k++]!, leaf: 0.6 }, 900);
  const petals = [c("#fff1d8"), c("#e9d4ff"), c("#ffe2ea")];
  for (let q = 0; q < 70; q++) {
    const s = q % 2 ? 1 : -1, x = s * (2 + r() * 8.5), z = 3.2 + r() * 6.5; if (!free(x, z)) continue; const y = ground(x, z), h = 0.16 + r() * 0.14;
    bag.add(lump(0.05 + r() * 0.02, 0, 0), petals[q % 3]!, at(x, y + h, z, 0, 0, 0, 1, 0.55, 1), { sway: 0.5, leaf: 0.5 });
    bag.add(mesh([x - 0.008, y, z, x + 0.008, y, z, x, y + h, z], [0, 1, 2]), dark, null, { ao: 0.8, sway: 0.2 }); if (q % 14 === 13) yield;
  }
  /* The near lawn, seen only on tall phones: the same flowers and stones at both edges, open grass in the middle. */
  const near = rng(43);
  for (let q = 0; q < 26; q++) {
    const x = 2.3 + near() * 3.6, z = 9.5 + near() * 10.5, h = 0.26 + near() * 0.22, s = 0.085 + near() * 0.035;
    for (const side of [-1, 1]) {
      const y = ground(side * x, z); if (nearPath(side * x, z) < 0.5) continue;
      bag.add(lump(s, 0, 0), petals[q % 3]!, at(side * x, y + h, z, 0, 0, 0, 1, 0.55, 1), { sway: 0.5, leaf: 0.5 });
      bag.add(mesh([side * x - 0.014, y, z, side * x + 0.014, y, z, side * x, y + h, z], [0, 1, 2]), dark, null, { ao: 0.8, sway: 0.2 });
    }
    if (q % 6 === 5) yield;
  }
  const rocks = rng(31), stone = c("#a2949c");
  for (const [x, z, s] of [[-6.9, 6.6, 0.5], [-6.3, 7.1, 0.28], [7.4, 6.2, 0.42], [8.1, 6.6, 0.6], [-11, 3, 0.55], [11.4, 2.4, 0.5], [3.4, 8.3, 0.3], [-3.0, 9.2, 0.34], [-4.5, 14.2, 0.5], [-3.8, 14.8, 0.28], [4.5, 14.2, 0.5], [3.8, 14.8, 0.28]] as const) bag.add(lump(s, 3, 0.22, 1.2, s * 40), stone.clone().multiplyScalar(0.85 + rocks() * 0.25), at(x, ground(x, z) + s * 0.15, z, rocks() * 6, 0, 0, 1.25, 0.72, 1), { ao: (p) => 0.5 + 0.5 * step(-s * 0.4, s * 0.3, p.y) });
}

/** Paper-cut ridges stepping back into the haze. */
function* distance(bag: Bag): Slices {
  const tones = [c("#3f7473"), c("#45698a"), c("#5d6aa3")];
  for (const [layer, [z, h, half, seed]] of [[-27, 5.4, 60, 1], [-46, 9.0, 90, 2], [-74, 14.5, 130, 3]].entries()) {
    const pos: number[] = [], idx: number[] = [], n = 80, rows = 6;
    for (let i = 0; i <= n; i++) {
      const x = -half! + (2 * half! * i) / n, u = x / (h! * 2.1), top = h! * (0.62 + 0.24 * Math.sin(u * 1.1 + seed! * 2.1) + 0.12 * Math.sin(u * 2.7 + seed!) + 0.18 * Math.min(1, Math.abs(x) / (half! * 0.4)));
      for (let j = 0; j < rows; j++) { const a = (j / (rows - 1)) * Math.PI * 0.55; pos.push(x, Math.sin(a) * top - (j ? 0 : 3), z! + Math.cos(a) * h! * 0.9); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    bag.add(mesh(pos, idx), (p, _n, o) => { o.copy(tones[layer]!).multiplyScalar(0.85 + 0.15 * wobble(p.x * 0.4, p.y * 0.4, 0)); }); yield;
  }
}

/** Lantern body in brass: foot, ribs meeting in pointed arches, shoulder. Origin at the centre of the foot. */
const glassProfile = (t: number) => 0.33 + 0.085 * Math.sin(Math.PI * (0.12 + t * 0.78)) - 0.03 * t;
const glassY = (t: number) => 0.27 + t * 0.7;
function* lanternBody(): Slices<Bag> {
  const b = new Bag(), brass = c("#d8a455"), dark = c("#8a5f35"), metal: Finish = { metal: 1 };
  const tone: Paint = (p, _n, o) => { o.copy(dark).lerp(brass, sat(0.45 + 0.4 * wobble(p.x * 6, p.y * 6, p.z * 6) + 0.25)); };
  b.add(turn(soften([[0, 0.045], [0.44, 0.045], [0.475, 0.075], [0.475, 0.12], [0.43, 0.15], [0.37, 0.185], [0.355, 0.215], [0.4, 0.235], [0.4, 0.27], [0.36, 0.285], [0, 0.285]], 0.014, 2), 48, octagon), tone, null, metal); yield;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add(lump(0.05, 2, 0), brass, at(Math.sin(a) * 0.42, 0.03, Math.cos(a) * 0.42), metal); }
  const on = (a: number, t: number, lift = 0.012): [number, number, number] => { const r = glassProfile(t) * octagon(a) + lift; return [Math.sin(a) * r, glassY(t), Math.cos(a) * r]; };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, w = Math.PI / 8;
    b.add(branch([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => on(a, t)), [0.021, 0.019, 0.021], 14, 7), tone, null, metal);
    for (const s of [-1, 1]) b.add(branch([0, 0.25, 0.5, 0.75, 1].map((u) => on(a + w + s * w * (1 - Math.pow(u, 1.7)) * 0.98, 0.6 + 0.3 * Math.pow(u, 0.75), 0.01)), [0.012, 0.012, 0.015], 9, 5), tone, null, metal);
    b.add(lump(0.026, 1, 0), brass, at(...on(a + w, 0.92, 0.012)), metal);
    b.add(branch([-1, -0.5, 0, 0.5, 1].map((u) => on(a + w + u * w, 0.16, 0.01)), [0.011, 0.011], 8, 5), tone, null, metal); yield;
  }
  return b;
}
/** Shoulder, onion dome with lit cut-outs, finial and carrying ring: one piece that lifts. Origin at the seam. */
function* lanternLid(): Slices<Bag> {
  const b = new Bag(), brass = c("#dcaa5c"), dark = c("#8a5f35");
  const tone: Paint = (p, _n, o) => { o.copy(dark).lerp(brass, sat(0.7 + 0.35 * wobble(p.x * 6, p.y * 6, p.z * 6))); };
  b.add(turn(soften([[0, -0.01], [0.36, -0.01], [0.4, 0.01], [0.4, 0.05], [0.365, 0.075], [0.35, 0.1], [0.355, 0.17], [0.31, 0.25], [0.22, 0.33], [0.12, 0.39], [0.07, 0.43], [0.06, 0.45], [0.095, 0.475], [0.095, 0.5], [0.05, 0.53], [0.03, 0.56], [0, 0.565]], 0.016, 2), 48, (a) => 1 + (octagon(a) - 1) * 0.9), tone, null, { metal: 1 }); yield;
  const slot = new Shape(); slot.moveTo(0, -0.05); slot.quadraticCurveTo(0.034, 0, 0, 0.062); slot.quadraticCurveTo(-0.034, 0, 0, -0.05);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; b.add(cut(slot, 0.012, 0.003, 5, 1), c("#ffd9a0"), at(Math.sin(a) * 0.35, 0.165, Math.cos(a) * 0.35, a, -0.32), { glow: 1 }); yield; }
  const loop: [number, number, number][] = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; loop.push([Math.sin(a) * 0.13, 0.68 + Math.cos(a) * 0.13, 0]); }
  b.add(branch(loop, [0.018, 0.018], 36, 7, true), tone, null, { metal: 1 });
  return b;
}
function lanternGlass() {
  const p: [number, number][] = []; for (let i = 0; i <= 12; i++) p.push([glassProfile(i / 12) - 0.006, glassY(i / 12)]);
  return turn(p, 56, octagon);
}


/** Branches that hang close to the lens, out of focus: they frame the picture and give it depth. One half-height of the picture is 1 here; the corner is at 0,0. */
function* nearLeaves(): Slices<BufferGeometry> {
  const b = new Bag(), r = rng(91), bark = c("#3b2536"), dark = c("#2c5a46"), light = c("#6f9a52");
  for (const [reach, drop, n] of [[0.95, 0.34, 9], [0.5, 0.62, 8]] as const) {
    b.add(branch([[-0.25, 0.16, 0], [reach * 0.35, -drop * 0.22, 0.02], [reach * 0.75, -drop * 0.7, 0], [reach, -drop, 0.03]], [0.022, 0.018, 0.012, 0.006], 14, 6), bark, null, { ao: 0.7, sway: 0.1 });
    for (let i = 0; i < n * 2; i++) {
      const t = 0.1 + (i / (n * 2)) * 0.95, x = reach * t, y = -drop * Math.pow(t, 1.35), a = (i % 2 ? 1 : -1) * (0.7 + r() * 0.5) - 0.5, l = 0.13 + r() * 0.08, w = l * 0.27, dx = Math.cos(a), dy = Math.sin(a), lift = 0.02 + r() * 0.03;
      const p: number[] = [x, y, 0]; for (const k of [0.3, 0.6]) p.push(x + dx * l * k - dy * w, y + dy * l * k + dx * w, lift, x + dx * l * k + dy * w, y + dy * l * k - dx * w, lift); p.push(x + dx * l, y + dy * l, -0.01);
      b.add(mesh(p, [0, 2, 1, 1, 2, 4, 1, 4, 3, 3, 4, 5]), dark.clone().lerp(light, r()), null, { ao: 0.75 + r() * 0.25, sway: 0.16, leaf: 1 });
    }
    yield;
  }
  return yield* b.bake();
}

/** Turned wooden peg people. */
function* peg(kind: "sara" | "mum" | "dad"): Slices<BufferGeometry> {
  const b = new Bag(), skin = c("#e3ad86"), ink = c("#3a2740"), soft: Finish = { ao: (p) => 0.62 + 0.38 * step(0, 0.4, p.y) };
  const face = (y: number, r: number) => {
    for (const s of [-1, 1]) { b.add(lump(r * 0.095, 1, 0), ink, at(s * r * 0.36, y + r * 0.02, r * 0.93, 0, 0, 0, 1, 1.25, 0.5)); b.add(lump(r * 0.17, 1, 0), c("#ee8f80"), at(s * r * 0.56, y - r * 0.26, r * 0.8, s * 0.6, 0, 0, 1, 0.7, 0.3)); }
    b.add(branch([[-r * 0.2, y - r * 0.27, r * 0.955], [0, y - r * 0.35, r * 0.955], [r * 0.2, y - r * 0.27, r * 0.955]], [r * 0.03, r * 0.03], 6, 5), ink);
  };
  if (kind === "sara") {
    const dress = c("#ffe3b8"), trim = c("#c9629a"), hair = c("#4b2f3d"), bag = c("#7a62c9");
    for (const s of [-1, 1]) b.add(lump(0.085, 2, 0), ink, at(s * 0.1, 0.05, 0.03, 0, 0, 0, 1, 0.7, 1.35), soft);
    b.add(turn(soften([[0, 0.1], [0.27, 0.1], [0.3, 0.14], [0.26, 0.3], [0.19, 0.52], [0.13, 0.66], [0, 0.68]], 0.04, 3), 26), (p, _n, o) => { o.copy(p.y < 0.2 ? trim : dress); }, null, soft);
    for (const s of [-1, 1]) { b.add(branch([[s * 0.13, 0.58, 0], [s * 0.24, 0.44, 0.03], [s * 0.27, 0.32, 0.07]], [0.06, 0.055, 0.05], 8, 8), dress); b.add(lump(0.055, 1, 0), skin, at(s * 0.275, 0.29, 0.075)); }
    yield; b.add(lump(0.215, 3, 0), skin, at(0, 0.84, 0)); yield;
    b.add(lump(0.235, 3, 0.02), hair, at(0, 0.885, -0.055, 0, 0.12)); b.add(lump(0.11, 3, 0.05), hair, at(0.19, 1.04, -0.07)); b.add(lump(0.11, 3, 0.05), hair, at(-0.19, 1.04, -0.07));
    for (const s of [-1, 1]) b.add(lump(0.05, 2, 0), trim, at(s * 0.13, 0.985, -0.04));
    b.add(box(0.3, 0.32, 0.16, 0.07), bag, at(0, 0.48, -0.22, 0, 0.1)); b.add(box(0.2, 0.13, 0.07, 0.03), bag.clone().multiplyScalar(0.75), at(0, 0.41, -0.31, 0, 0.1));
    face(0.84, 0.215);
  } else {
    const mum = kind === "mum", robe = c(mum ? "#8a6fb0" : "#f4ead9"), cloth = c(mum ? "#e6d8f2" : "#fff8ea");
    b.add(turn(soften([[0, 0.02], [0.33, 0.02], [0.35, 0.07], [0.29, 0.45], [0.24, 0.85], [0.17, 1.08], [0, 1.1]], 0.05, 3), 26), robe, null, soft);
    for (const s of [-1, 1]) { b.add(branch([[s * 0.19, 0.97, 0], [s * 0.3, 0.74, 0.03], [s * 0.3, 0.54, 0.08]], [0.075, 0.07, 0.06], 8, 8), robe); b.add(lump(0.06, 1, 0), skin, at(s * 0.3, 0.5, 0.085)); }
    yield; b.add(lump(0.225, 3, 0), skin, at(0, 1.27, 0)); yield;
    if (mum) { b.add(lump(0.265, 3, 0.02), cloth, at(0, 1.3, -0.055, 0, 0.1)); b.add(turn(soften([[0.3, 0.9], [0.31, 0.94], [0.22, 1.08], [0.19, 1.16], [0, 1.18]], 0.04), 28), cloth, at(0, 0.02, -0.02)); }
    else { b.add(lump(0.262, 3, 0.02), cloth, at(0, 1.315, -0.055, 0, 0.1)); b.add(turn(soften([[0.27, 0.92], [0.28, 0.96], [0.25, 1.2], [0.2, 1.3], [0, 1.3]], 0.04), 28), cloth, at(0, 0, -0.1, 0, 0, 0, 1, 1, 0.7)); const o: [number, number, number][] = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; o.push([Math.sin(a) * 0.225, 1.46, -0.06 + Math.cos(a) * 0.225]); } b.add(branch(o, [0.022, 0.022], 28, 6, true), ink); }
    face(1.27, 0.225);
  }
  return yield* b.bake();
}

export interface Models {
  world: BufferGeometry; homeMum: BufferGeometry; homeDad: BufferGeometry; panes: BufferGeometry; lantern: BufferGeometry; lid: BufferGeometry; glass: BufferGeometry;
  near: BufferGeometry; sara: BufferGeometry; mum: BufferGeometry; dad: BufferGeometry;
}
function* everything(): Slices<Models> {
  const w = new Bag();
  for (const part of [distance, terrain, paths, clearing]) { yield* part(w); yield; }
  landings(w); yield;
  for (const part of [bench, fence, bigTree, smallTrees, meadow]) { yield* part(w); yield; }
  const world = yield* w.bake(), one = yield* house(); yield;
  /* The houses stand apart from the rest so close shots can move both out of the picture together. */
  const homeMum = yield* new Bag().stamp(one, left).bake(), homeDad = yield* new Bag().stamp(one, right, one.alt!).bake();
  const lantern = yield* (yield* lanternBody()).bake(), lid = yield* (yield* lanternLid()).bake(), glass = lanternGlass(); yield;
  const lit = panes(); yield;
  return { world, homeMum, homeDad, panes: lit, lantern, lid, glass, near: yield* nearLeaves(), sara: yield* peg("sara"), mum: yield* peg("mum"), dad: yield* peg("dad") };
}
/** Runs sliced work a few milliseconds at a time; `pause` lets the browser answer presses and paint in between. */
export async function inSlices<T>(work: Slices<T>, pause: () => Promise<void>): Promise<T> {
  for (let since = performance.now(); ;) {
    const step = work.next(); if (step.done) return step.value;
    if (performance.now() - since > 6) { await pause(); since = performance.now(); }
  }
}
export const buildModels = (pause: () => Promise<void>) => inSlices(everything(), pause);
