import {
  AlwaysDepth, BufferAttribute, BufferGeometry, Color, CustomBlending, DataTexture, DepthTexture, DoubleSide, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OneFactor, OrthographicCamera, PerspectiveCamera,
  PlaneGeometry, Points, RepeatWrapping, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
  LinearSRGBColorSpace, type IUniform,
} from "three";
import { FEELINGS } from "@/lib/feelings";
import { lanternAt, motion, scene as bus, spots, type Direction } from "./bus";
import { rng, type Slices } from "./kit";
import { createLens } from "./post";
import { buildModels, inSlices, DOORS, GLASS_Y, HOUSE, LANTERN_SCALE, REST, WALK, WINDOWS } from "./model";
import * as glsl from "./shaders";
import { clamp, filmEmber, filmFeeling, filmLid, filmChild, filmMeet, filmParents, filmPose, filmStill, filmSway, filmTod, forward, lookFor, placeFor, smooth, staticPose, STORY_WALK, visit, type MutablePose, type Place, type Pose } from "./shots";

export interface Stats { calls: number; triangles: number; dpr: number; scale: number; fps: number; avgFrameMs: number; running: boolean; eye: number[]; lantern: number[] }
export interface World { setActive(on: boolean): void; stats(): Stats; dispose(): void }
/** `onReady` is told how long the picture takes to appear. `bleed` draws that much more above and below the frame, for the poster. */
interface Options { bleed?: number; /** Dots per unit to draw the world at, whatever the screen: for the picture tools. */ scale?: number; /** A camera of its own, for the pictures on the doors. */ pose?: Pose; /** The free part of the picture, in place of the one the page leaves, for tests/poster/stills.mjs. */ region?: { l: number; t: number; w: number; h: number }; onReady(ms: number): void; onLost(): void; onRestored(): void; onTooSlow(): void }
/** How far a house moves in close shots: enough to clear the picture on very wide windows too. */
const ASIDE = 9;
/** Seconds the letter takes to fold and drop into the lantern (components/child/flight.ts). The lid shuts on it then. */
const LETTER = 0.78;
/** Where each light sits in the glass, by how many there are: facing the viewer, in the gaps between the ribs, never behind one another. */
const SLOTS: readonly (readonly (readonly [number, number])[])[] = [
  [], [[0, 0.61]], [[-0.092, 0.57], [0.092, 0.65]], [[-0.09, 0.53], [0.09, 0.53], [0, 0.695]], [[0, 0.745], [-0.093, 0.605], [0.093, 0.605], [0, 0.462]],
  [[-0.262, 0.71], [0, 0.75], [0.262, 0.71], [-0.085, 0.53], [0.085, 0.53]], [[-0.262, 0.73], [0, 0.76], [0.262, 0.73], [-0.262, 0.51], [0, 0.54], [0.262, 0.51]],
  [[-0.262, 0.72], [0, 0.735], [0.262, 0.72], [-0.262, 0.51], [-0.083, 0.55], [0.083, 0.55], [0.262, 0.51]], [[-0.262, 0.715], [-0.083, 0.735], [0.083, 0.7], [0.262, 0.735], [-0.262, 0.5], [-0.083, 0.535], [0.083, 0.495], [0.262, 0.535]],
];
/** The fewer the lights, the larger each one can be. */
const SIZES = [0.09, 0.105, 0.082, 0.074, 0.068, 0.066, 0.066, 0.064, 0.064];
/** The face of each feeling: [mouth, brows, eyes, open mouth, kind of eye] (see marbleFragment). */
const FACES: Record<string, readonly [number, number, number, number, number]> = {
  happy: [1, 0, 1, 1, 0], missing: [0.35, 0.55, 1.05, 0, 0], worried: [-0.5, 0.9, 1, 0, 0], sad: [-1, 0.8, 0.85, 0, 0], angry: [-0.75, -1, 0.9, 0, 0], confused: [0.05, 0.1, 1, 0, -1], loved: [0.95, 0, 1, 0, 1], tired: [-0.15, 0.25, 0.3, 0, 0],
};
/** How far along its way a light is when the lantern takes it in. */
const ARRIVED = 0.86;
/** Seconds the lantern takes to slip out of sight in one place and appear in another. */
const SWAP = 0.4;
/** A pane of the glass, not a rib, faces the viewer. */
const TURN = Math.PI / 8;

/** Critically damped spring, solved exactly, so motion is identical at 30, 60 or 144 frames a second. */
class Spring {
  x: number; v = 0; g: number;
  constructor(value = 0, public t = 0.7) { this.x = this.g = value; }
  step(dt: number, t = this.t) {
    const w = 2 / t, d = this.x - this.g, k = (this.v + w * d) * dt, e = Math.exp(-w * dt);
    this.v = (this.v - w * k) * e; this.x = this.g + (d + k) * e;
  }
  snap(v = this.g) { this.x = this.g = v; this.v = 0; }
  get moving() { return Math.abs(this.x - this.g) + Math.abs(this.v) * 0.2 > 0.002 * (1 + Math.abs(this.g)); }
}

interface Palette { top: Color; mid: Color; low: Color; horizon: Color; sun: Color; ambSky: Color; ambGround: Color; fill: Color; key: Color; rim: Color }
const lin = (hex: string, k = 1) => new Color(hex).multiplyScalar(k);
const SUNSET: Palette = { top: lin("#191650"), mid: lin("#43358c"), low: lin("#c05f80"), horizon: lin("#ffa262", 1.25), sun: new Color(0.95, 0.36, 0.08), ambSky: lin("#a9a6ee", 0.3), ambGround: lin("#a07884", 0.2), fill: lin("#d9cdf2", 0.26), key: lin("#ff9a56", 4.2), rim: lin("#ffa873", 1.25) };
/** The sky turns violet-blue before it goes dark, with one thin warm band left on the horizon. A straight mix of sunset and night would be brown. */
const BLUE: Palette = { top: lin("#100d3c"), mid: lin("#2a2478"), low: lin("#5c3f98"), horizon: lin("#c0709a"), sun: new Color(0.6, 0.18, 0.08), ambSky: lin("#8c94ee", 0.26), ambGround: lin("#67589a", 0.18), fill: lin("#c5c4f6", 0.18), key: lin("#d08fd6", 1.7), rim: lin("#b697ff", 0.9) };
const NIGHT: Palette = { top: lin("#0a0826"), mid: lin("#1a1650"), low: lin("#2c2a7e"), horizon: lin("#5b55ae"), sun: new Color(0.12, 0.08, 0.16), ambSky: lin("#828ee6", 0.2), ambGround: lin("#5a5092", 0.14), fill: lin("#b9bbf2", 0.11), key: lin("#94a4ff", 1.05), rim: lin("#98a2ff", 0.85) };
const DAWN: Palette = { top: lin("#4f76c8"), mid: lin("#a0a4e2"), low: lin("#ffb6a8"), horizon: lin("#ffd3a0", 1.2), sun: new Color(0.9, 0.5, 0.18), ambSky: lin("#ccd0f8", 0.44), ambGround: lin("#b0908c", 0.3), fill: lin("#ffeadb", 0.34), key: lin("#ffc27c", 3.4), rim: lin("#ffd9a8", 1.0) };
const between = (a: Palette, b: Palette, t: number) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, (v as Color).clone().lerp(b[k as keyof Palette], t)])) as unknown as Palette;
/** One whole day as [hour, colours]. Everything between two of them is a blend, and after 3 it begins again. */
const DAY: readonly (readonly [number, Palette])[] = [[0, SUNSET], [0.3, between(SUNSET, NIGHT, 0.3)], [0.6, BLUE], [1, NIGHT], [2, DAWN], [3, SUNSET]];
const AMBER = new Color(1, 0.6, 0.2);
/* The light comes from low behind the big tree, so both houses get the same long shadows towards the viewer. */
const KEY_DIR = new Vector3(0, 0.36, -0.93).normalize(), SUN_DIR = new Vector3(0, 0.055, -1).normalize(), FILL_DIR = new Vector3(0, 0.55, 0.83).normalize();
/** In the opening film the child stands between the two homes and looks at the lantern. */
const FILM_CHILD = new Vector3(0.92, 0, 1.3), FILM_FACE = -0.95, FILM_MIDDLE = new Vector3(0, 0, 2.72), FILM_PARENT = new Vector3(2.15, 0.05, 1.75);
const PLACES: Record<Place, Vector3> = { middle: REST.middle, mum: REST.mum, dad: REST.dad, counsellor: REST.counsellor };

function* grainTexture(): Slices<DataTexture> {
  const n = 256, r = rng(2), layers = [4, 9, 23, 61].map((f) => ({ f, v: Float32Array.from({ length: f * f }, () => r()) }));
  const sample = (x: number, y: number, l: { f: number; v: Float32Array }) => {
    const u = (x / n) * l.f, v = (y / n) * l.f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p: number, o: number) => l.v[(o % l.f) * l.f + (p % l.f)]!;
    return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
  };
  const h = new Float32Array(n * n), data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) h[y * n + x] = sample(x, y, layers[1]!) * 0.3 + sample(x, y, layers[2]!) * 0.4 + sample(x, y, layers[3]!) * 0.3; if (y % 16 === 15) yield; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (x === 0 && y % 16 === 15) yield;
    const i = (y * n + x) * 4, c = h[y * n + x]!, dx = h[y * n + ((x + 1) % n)]! - c, dy = h[((y + 1) % n) * n + x]! - c;
    data[i] = clamp(0.5 + (c - 0.5) * 1.6) * 255; data[i + 1] = clamp(0.5 - dx * 4) * 255; data[i + 2] = clamp(0.5 - dy * 4) * 255;
    data[i + 3] = (sample(x, y, layers[0]!) * 0.65 + sample(x, y, layers[1]!) * 0.35) * 255;
  }
  const t = new DataTexture(data, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** `context` belongs to `canvas` and was asked for before this file was downloaded, so browsers without WebGL never fetch three.js. */
export async function createWorld(host: HTMLElement, canvas: HTMLCanvasElement, context: WebGL2RenderingContext, opt: Options, cancelled: () => boolean): Promise<World | null> {
  /* Presses and paints go first; the build picks up after them. */
  const s0 = (globalThis as { scheduler?: { yield?(): Promise<void> } }).scheduler;
  const pause = () => (s0?.yield ? s0.yield() : new Promise<void>((r) => setTimeout(r, 0)));
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = LinearSRGBColorSpace; /* shaders encode sRGB themselves, with dither */
  renderer.setClearColor(0x030209, 1); renderer.info.autoReset = false;
  const lens = createLens(renderer);
  let broken = false;
  renderer.debug.onShaderError = (gl, program, vs, fs) => { broken = true; console.error("wasat scene shader:", gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)); };
  const trash: { dispose(): void }[] = [lens];
  const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const abort = () => { trash.forEach((x) => x.dispose()); renderer.dispose(); renderer.forceContextLoss(); return null; };

  let models: Awaited<ReturnType<typeof buildModels>>;
  try { await pause(); models = await buildModels(pause); } catch (e) { abort(); throw e; }
  Object.values(models).forEach((g: BufferGeometry) => keep(g));
  if (cancelled()) return abort();
  const grain = keep(await inSlices(grainTexture(), pause)); await pause();

  /* ---------- shared uniforms ---------- */
  const col = () => new Color(), u = {
    uSkyTop: { value: col() }, uSkyMid: { value: col() }, uSkyLow: { value: col() }, uHorizon: { value: col() }, uSun: { value: col() },
    uAmbSky: { value: col() }, uAmbGround: { value: col() }, uFill: { value: col() }, uKey: { value: col() }, uRim: { value: col() },
    uWarm: { value: new Color(1, 0.55, 0.2) }, uFillDir: { value: FILL_DIR }, uKeyDir: { value: KEY_DIR },
    uAside: { value: new Vector2() }, uWinPos: { value: [WINDOWS.mumLight.clone(), WINDOWS.dadLight.clone()] }, uWinDir: { value: [new Vector3(Math.sin(HOUSE.yaw), 0, Math.cos(HOUSE.yaw)), new Vector3(-Math.sin(HOUSE.yaw), 0, Math.cos(HOUSE.yaw))] },
    uWin: { value: new Vector2(0.8, 0.8) },
    uLanPos: { value: new Vector3() }, uLanCol: { value: AMBER.clone() }, uLan: { value: 0 }, uReach: { value: 1 }, uLanYaw: { value: 0 }, uFocus: { value: 20 }, uFlash: { value: 0 },
    uBlob: { value: [new Vector4(), new Vector4(), new Vector4(), new Vector4()] },
    uPool: { value: null as DataTexture | null }, uGrain: { value: grain }, uShadow: { value: null as DepthTexture | null }, uShadowMatrix: { value: new Matrix4() },
    uFade: { value: 1 }, uTime: { value: 0 }, uStars: { value: 0 }, uPx: { value: 1 }, uMist: { value: 0.3 }, uMotes: { value: 0 }, uMoteCol: { value: col() }, uUnproject: { value: new Matrix4() }, uCamLocal: { value: new Vector3() },
    uOrbR: { value: 0.064 }, uOrb: { value: Array.from({ length: glsl.ORBS }, () => new Vector4()) }, uOrbCol: { value: Array.from({ length: glsl.ORBS }, () => new Color()) },
  };
  const uniforms = u as unknown as Record<string, IUniform>;
  const POOL = 64, poolData = new Uint8Array(POOL * 4).fill(255), pool = keep(new DataTexture(poolData, POOL, 1));
  pool.wrapS = RepeatWrapping; pool.magFilter = pool.minFilter = LinearFilter; pool.needsUpdate = true; u.uPool.value = pool;
  const material = (vertexShader: string, fragmentShader: string, extra: Partial<ConstructorParameters<typeof ShaderMaterial>[0]> = {}) => keep(new ShaderMaterial({ uniforms, vertexShader, fragmentShader, toneMapped: false, fog: false, ...extra }));
  const additive = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor } as const;

  /* ---------- objects ---------- */
  const root = new Scene(), place = new Group(), camera = new PerspectiveCamera(27, 1, 1, 420);
  root.matrixWorldAutoUpdate = true; root.add(place);
  const clay = material(glsl.clayVertex, glsl.clayFragment, { side: DoubleSide, blending: NoBlending });
  const add = (g: BufferGeometry, m: ShaderMaterial, parent: Group | Scene = place, order = 0) => { const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; parent.add(o); return o; };
  const worldMesh = add(models.world, clay); worldMesh.matrixAutoUpdate = false;
  const homeMum = add(models.homeMum, clay), homeDad = add(models.homeDad, clay);
  const panes = add(models.panes, material(glsl.paneVertex, glsl.paneFragment, { side: DoubleSide })); panes.matrixAutoUpdate = false;
  const lantern = new Group(), lid = new Group(); lantern.scale.setScalar(LANTERN_SCALE); lantern.rotation.order = "YXZ"; place.add(lantern); lantern.add(lid);
  add(models.lantern, clay, lantern, -1); add(models.lid, clay, lid, -1);
  const glass = add(models.glass, material(glsl.glassVertex, glsl.glassFragment, { transparent: true, depthWrite: true }), lantern, 6);
  const elders = material(glsl.clayVertex, glsl.clayFragment, { side: DoubleSide, blending: NoBlending, defines: { FADE: 1 }, uniforms: { ...uniforms, uFade: { value: 1 } } }), people = material(glsl.clayVertex, glsl.clayFragment, { side: DoubleSide, blending: NoBlending, defines: { FADE: 1 } }), sara = add(models.sara, people), mum = add(models.mum, elders), dad = add(models.dad, elders); sara.rotation.order = mum.rotation.order = dad.rotation.order = "YXZ";

  const tri = keep(new BufferGeometry()); tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  add(tri, material(glsl.skyVertex, glsl.skyFragment, { depthWrite: false }), root, 2);
  const starGeo = keep(new BufferGeometry());
  {
    const r = rng(77), n = 900, pos = new Float32Array(n * 3), info = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const az = (r() - 0.5) * 2.3, el = 0.03 + Math.pow(r(), 0.8) * 1.3, big = Math.pow(r(), 7);
      pos.set([Math.sin(az) * Math.cos(el) * 200, Math.sin(el) * 200, -Math.cos(az) * Math.cos(el) * 200], i * 3); info.set([1.9 + big * 3.8, 0.3 + r() * 0.45 + big * 0.35, 0.5 + r() * 1.3], i * 3);
    }
    starGeo.setAttribute("position", new BufferAttribute(pos, 3)); starGeo.setAttribute("aStar", new BufferAttribute(info, 3));
  }
  const stars = new Points(starGeo, material(glsl.starVertex, glsl.starFragment, additive)); stars.frustumCulled = false; stars.renderOrder = 3; root.add(stars);

  const moteGeo = keep(new BufferGeometry());
  {
    const r = rng(5), n = 90, at3 = new Float32Array(n * 3), info = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { at3.set([(r() - 0.5) * 19, 0.3 + Math.pow(r(), 1.3) * 5.2, -5 + r() * 19], i * 3); info.set([0.5 + r() * 0.9, r(), 0.6 + r() * 0.9], i * 3); }
    moteGeo.setAttribute("position", new BufferAttribute(at3, 3)); moteGeo.setAttribute("aStar", new BufferAttribute(info, 3));
  }
  const motes = new Points(moteGeo, material(glsl.moteVertex, glsl.moteFragment, additive)); motes.frustumCulled = false; motes.renderOrder = 8; place.add(motes);
  /* Held in front of the lens, the same branch in both corners. */
  const frame = new Group(), nearL = add(models.near, clay, frame), nearR = add(models.near, clay, frame); root.add(frame);

  const plane = keep(new PlaneGeometry(1, 1));
  const instanced = (n: number) => { const g = keep(new InstancedBufferGeometry()); g.index = plane.index; g.setAttribute("position", plane.getAttribute("position")); g.setAttribute("uv", plane.getAttribute("uv")); g.instanceCount = n; return g; };
  const HALOS = 20, haloGeo = instanced(HALOS), haloPos = new InstancedBufferAttribute(new Float32Array(HALOS * 4), 4), haloCol = new InstancedBufferAttribute(new Float32Array(HALOS * 4), 4);
  haloPos.setUsage(35048); haloCol.setUsage(35048); haloGeo.setAttribute("iPos", haloPos); haloGeo.setAttribute("iCol", haloCol);
  add(haloGeo, material(glsl.haloVertex, glsl.haloFragment, { ...additive, depthTest: false }), place, 7);
  const MARBLES = 8, marbleGeo = instanced(MARBLES), buffer = () => { const a = new InstancedBufferAttribute(new Float32Array(MARBLES * 4), 4); a.setUsage(35048); return a; }, mPos = buffer(), mCol = buffer(), mFace = buffer(), mMore = buffer();
  marbleGeo.setAttribute("iPos", mPos); marbleGeo.setAttribute("iCol", mCol); marbleGeo.setAttribute("iFace", mFace); marbleGeo.setAttribute("iMore", mMore);
  const marbles = add(marbleGeo, material(glsl.marbleVertex, glsl.marbleFragment, { transparent: true, depthWrite: true }), place, 9); marbles.visible = false;
  /* Never cut by the ground or the stone: they stand where the page put them. Their depth still counts for the lens. */
  (marbles.material as ShaderMaterial).depthFunc = AlwaysDepth;
  FEELINGS.forEach((f, i) => { const c = new Color(f.color), [a, b, e, g] = FACES[f.id]!; mCol.array.set([c.r, c.g, c.b, 1], i * 4); mFace.array.set([a, b, e, g], i * 4); });
  const mistGeo = instanced(5);
  mistGeo.setAttribute("iPos", new InstancedBufferAttribute(new Float32Array([-9, 1.3, -8.6, 0.1, 10, 1.4, -9.4, 0.47, 0, 1.6, -13, 0.73, -16, 2.4, -19, 0.29, 15, 2.6, -21, 0.88]), 4));
  mistGeo.setAttribute("iSize", new InstancedBufferAttribute(new Float32Array([20, 3, 21, 3.2, 34, 3.8, 34, 5, 36, 5.4]), 2));
  add(mistGeo, material(glsl.mistVertex, glsl.mistFragment, { transparent: true, depthWrite: false }), place, 4);

  /* ---------- one shadow map: the key light never moves, so it is redrawn only while the houses do ---------- */
  const SHADOW = 2048, depth = keep(new DepthTexture(SHADOW, SHADOW, UnsignedIntType)); depth.compareFunction = LessEqualCompare; depth.minFilter = depth.magFilter = LinearFilter;
  const shadowTarget = keep(new WebGLRenderTarget(SHADOW, SHADOW, { depthTexture: depth, generateMipmaps: false })), sun = new OrthographicCamera(-14, 14, 11, -9, 1, 70);
  sun.position.copy(KEY_DIR).multiplyScalar(34).add(new Vector3(0, 1.5, 0)); sun.lookAt(0, 1.5, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
  u.uShadowMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
  const shadowScene = new Scene(), casterMaterial = material(glsl.depthVertex, glsl.depthFragment, { side: DoubleSide });
  const cast = (g: BufferGeometry) => { const o = new Mesh(g, casterMaterial); o.frustumCulled = false; shadowScene.add(o); return o; }; cast(models.world); const castMum = cast(models.homeMum), castDad = cast(models.homeDad), castSara = cast(models.sara); castSara.visible = false;
  const shadowAt = new Vector2(); let shadowSara = false;
  const drawShadow = () => { shadowAt.copy(u.uAside.value); castMum.position.x = -shadowAt.x; castDad.position.x = shadowAt.y; castSara.visible = shadowSara = dir.shot === "film"; castSara.position.set(FILM_CHILD.x, 0.07, FILM_CHILD.z); u.uShadow.value = null; renderer.setRenderTarget(shadowTarget); renderer.clear(); renderer.render(shadowScene, sun); renderer.setRenderTarget(null); u.uShadow.value = depth; };

  /* ---------- state ---------- */
  const cam = { x: new Spring(), y: new Spring(), z: new Spring(), yaw: new Spring(), pitch: new Spring(), fov: new Spring(27), dist: new Spring(3), rl: new Spring(), rt: new Spring(), rw: new Spring(1), rh: new Spring(1) };
  const camAll = Object.values(cam);
  const s = { tod: new Spring(0, 0.8), lid: new Spring(0, 0.4), ember: new Spring(0, 0.45), reach: new Spring(1, 0.6), winMum: new Spring(0.8, 0.4), winDad: new Spring(0.8, 0.4), fig: new Spring(0, 0.16), call: new Spring(0, 0.3), film: new Spring(0, 0.08), flash: new Spring(0, 0.2), tiltX: new Spring(0, 0.35), tiltZ: new Spring(0, 0.35), px: new Spring(0, 0.5), py: new Spring(0, 0.5), walk: new Spring(STORY_WALK[0], 0.9), face: new Spring(0, 0.35), aside: new Spring(0, 0.6), away: new Spring(0, 0.6), size: new Spring(0.09, 0.45) };
  const sAll = Object.values(s);
  const orbs = FEELINGS.map((f, i) => {
    const c = new Color(f.color), m = Math.max(c.r, c.g, c.b); c.setRGB(Math.pow(c.r / m, 1.15), Math.pow(c.g / m, 1.15), Math.pow(c.b / m, 1.3)); u.uOrbCol.value[i]!.copy(c);
    return { id: f.id, color: c, on: false, picked: false, hold: 0, w: new Spring(0, 0.3), a: new Spring((i / 8) * 6.283, 0.5), px: new Spring(0, 0.45), py: new Spring(0.62, 0.45), fly: new Spring(0, 0.42), hot: new Spring(0, 0.14), gx: new Spring(0, 0.18), gy: new Spring(0, 0.18), x: 0, y: 0, r: 0, seen: 0 };
  });
  u.uOrbCol.value[8]!.copy(AMBER);
  const pose: MutablePose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 27, w: 1, h: 1 };
  const want = new Vector3().copy(REST.middle), pos = new Vector3().copy(REST.middle), prev = new Vector3().copy(REST.middle), from = new Vector3(), c1 = new Vector3(), c2 = new Vector3(), to = new Vector3();
  let where: Place = "middle", flight = 1, flightTime = 2.6, swap = 0, swapTo: Place | null = null, camWait = 0, lidWait = 0, turn = 0, snapUntil = 0, yaw = 0, yawFrom = 0, yawTo = 0;
  let dir: Direction = bus.get(), shotAge = 9, W = 1, H = 1, time = 0, walkPhase = 0;
  let active = false, disposed = false, lost = false, ready = false, raf = 0, last = 0, tick = 0, resumeAt = 0, running = false;
  const osCalm = matchMedia("(prefers-reduced-motion: reduce)"), hover = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = () => osCalm.matches || motion.isPaused();
  const narrow = () => W < 900;
  /** The film and the flight use the whole window; a phone on its side then has the wide picture, as its captions do. */
  const whole = () => dir.shot === "film" || dir.shot === "still" || dir.shot === "travel" || dir.shot === "feelings";

  /* ---------- quality: the canvas always has the screen's own pixels; only the size the world is drawn at inside it changes ---------- */
  let tier = 0, slow = 0, frames = 0, spent = 0, ema = 16.7, fps = 0, drawn = 0, fpsAt = 0, holdUntil = 0;
  /** The drop now being tried, the pace the browser keeps whatever is drawn, and how long all has been well. */
  let trial: { tier: number; avg: number } | null = null, pace = 0, well = 0, raised = 0;
  const density = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const tiers = () => { const d = density(); if (opt.scale) return [opt.scale, opt.scale, opt.scale];
    /* Ordinary screens: drawn larger than the screen where that is cheap, which smooths every edge. Fine phone screens: nearly all of it, and never under half. Never more than this many pixels in all. */
    const most = Math.sqrt(5.6e6 / Math.max(1, W * H)), best = Math.max(1, Math.min(Math.max(1.5, Math.min(d, 2.4)), most));
    return [best, Math.min(best, Math.max(d * 0.63, 1.25)), Math.min(best, Math.max(d * 0.5, 1))]; };
  const dpr = () => tiers()[tier]!;
  const lower = () => { const t = tiers(), now = t[tier]!; while (tier < 2 && t[tier]! >= now) tier++; };

  /* ---------- the free part of a phone screen: under the top buttons, above the sheet ---------- */
  let sheet: HTMLElement | null = null, sheetTop = 0, strip = 0, stripTimer = 0;
  const sheets = new ResizeObserver(() => measure());
  /** `offsetTop` ignores the sheet's own glide, so the camera heads straight for the final frame. */
  function measure() {
    if (disposed) return;
    const el = document.querySelector<HTMLElement>(".panel");
    if (el !== sheet) { sheets.disconnect(); sheet = el; if (el) sheets.observe(el); }
    const top = el ? el.offsetTop : 0; if (top === sheetTop) return;
    sheetTop = top; crop();
    if (!ready || !narrow() || whole()) return;
    aim(); if (calm()) { settle(); render(); } else { if (performance.now() < snapUntil) camAll.forEach((q) => q.snap()); if (allowed()) render(); wake(); }
  }
  /** Nothing is drawn behind the sheet. The strip grows at once and shrinks only after the sheet has finished gliding up. */
  function crop() {
    const all = !narrow() || !sheetTop || whole(), next = all ? H : Math.min(H, sheetTop + 30);
    clearTimeout(stripTimer);
    if (next >= strip) cut(next); else stripTimer = window.setTimeout(() => cut(next), 450);
  }
  function cut(to: number) { if (disposed) return; strip = to; renderer.setScissorTest(to < H); if (to < H) renderer.setScissor(0, H - to, W, to); lens.crop(to, H); }
  function region(full: boolean) {
    if (opt.region) { cam.rl.g = opt.region.l; cam.rt.g = opt.region.t; cam.rw.g = opt.region.w; cam.rh.g = opt.region.h; return; }
    const bleed = opt.bleed ?? 0; cam.rl.g = 0; cam.rt.g = bleed; cam.rw.g = W; cam.rh.g = H - bleed * 2; if (full) return;
    if (!narrow()) { cam.rw.g = W - 610; return; }
    /* Small phones have no height to give away, and the tree may stand between the buttons. */
    const top = H < 700 ? 28 : 72, bottom = sheetTop ? sheetTop - (H < 700 ? 8 : 16) : H * 0.45;
    cam.rt.g = top; cam.rh.g = Math.max(110, bottom - top);
  }
  function aim() {
    const film = dir.shot === "film", still = dir.shot === "still";
    region(whole());
    if (opt.pose) { const p = opt.pose; Object.assign(pose, p, { x: p.t[0], y: p.t[1], z: p.t[2] }); }
    else if (still) { pose.x = 0; pose.y = 60; pose.z = 0; pose.yaw = 0; pose.pitch = -0.8; pose.fov = 46; pose.w = pose.h = 6; }
    else if (film) filmPose(calm() ? filmStill(s.film.g) : s.film.x, narrow() && W < H, pose);
    else { const p = staticPose(dir, narrow()); pose.x = p.t[0]; pose.y = p.t[1]; pose.z = p.t[2]; pose.yaw = p.yaw; pose.pitch = p.pitch; pose.fov = p.fov; pose.w = p.w; pose.h = p.h; }
    const tan = Math.tan((pose.fov * Math.PI) / 360), aspect = cam.rw.g / cam.rh.g;
    cam.x.g = pose.x; cam.y.g = pose.y; cam.z.g = pose.z; cam.yaw.g = pose.yaw; cam.pitch.g = pose.pitch; cam.fov.g = pose.fov;
    let far = Math.max(pose.h, pose.w / aspect) / tan;
    /* The film keeps one distance for every phone and one for every wide window, and the lens takes up the difference: each window then shows a plain crop of the same view, which is what lets the poster fit them all. */
    if (film) { const d = Math.max(pose.h, pose.w / (narrow() && W < H ? 390 / 844 : 1.606)) / tan; cam.fov.g = (Math.atan((far * tan) / d) * 360) / Math.PI; far = d; }
    cam.dist.g = Math.log(far);
  }
  function fly(p: Place, jump: boolean) {
    where = p; to.copy(PLACES[p]);
    if (jump) { flight = 1; want.copy(to); pos.copy(to); prev.copy(to); return; }
    if (pos.distanceToSquared(to) < 0.01) { flight = 1; want.copy(to); return; }
    from.copy(pos); const rise = p === "counsellor" || from.z < -1 ? 1.5 : 2.3;
    c1.copy(from).lerp(to, 0.12); c1.y = Math.max(from.y, 0.4) + rise; c1.z += 0.5;
    c2.copy(from).lerp(to, 0.86); c2.y = to.y + rise * 1.05; c2.z += 0.45;
    if (p === "counsellor") { c1.x -= 1.1; c2.x -= 0.9; }
    yawFrom = yaw; yawTo = Math.ceil((yaw + 0.8) / Math.PI) * Math.PI; flight = -0.1; flightTime = 2.5;
  }
  function apply(next: Direction, first: boolean) {
    const before = dir, shotChange = first || before.shot !== next.shot, change = shotChange || (next.shot !== "support" && before.target !== next.target) || (next.shot === "story" && before.beat !== next.beat);
    const cutTo = shotChange && bus.takeCut() && ready;
    dir = next;
    const k = lookFor(next.shot), film = next.shot === "film", still = next.shot === "still";
    place.visible = !still;
    /* Coming back to the film, it starts where the page is, not where it was left. */
    if (film) { s.film.g = clamp(next.progress, 0, 1.25); if (shotChange || shotAge < 0.15) s.film.snap(); } else s.film.snap(s.film.x);
    const written = next.shot === "write" ? clamp(next.progress) : 0, dawn = next.shot === "reply" || next.shot === "parentSent";
    s.tod.t = film ? 0.4 : dawn ? 1.4 : 0.8; s.lid.t = film ? 0.12 : 0.4;
    /* The film follows the scroll both ways; everywhere else the sky only runs forward. */
    if (film && shotChange) turn = Math.round((s.tod.x - filmTod(s.film.x)) / 3);
    s.tod.g = film ? filmTod(s.film.x) + turn * 3 : forward(next.tod, s.tod.x); if (!film && s.tod.g - s.tod.x > 1.2) s.tod.t = 1.5; s.lid.g = film ? filmLid(s.film.x) : k.lid; s.reach.g = k.reach + 0.5 * written; s.fig.g = film ? filmChild(s.film.x) : k.figures;
    let chosen = 0; const waiting = !!spots.read && spots.show > 0.4;
    orbs.forEach((o, i) => {
      const mine = next.shot !== "threshold" && next.shot !== "story" && next.feelings.includes(o.id);
      if (!mine) { o.hold = 0; o.fly.g = 0; }
      else if (!o.picked && !first && !calm()) { if (waiting) o.hold = 1.4; else if (!film) s.flash.v += 5; }
      if (mine) { o.fly.g = 1; if (!waiting || first || calm()) o.fly.snap(); }
      o.picked = mine; o.on = mine || (film && filmFeeling(s.film.x, i) > 0); o.w.g = weight(o, i); if (o.on) chosen++;
    });
    s.ember.g = film ? flame(s.film.x) : (chosen ? 0.12 : k.ember) + 0.2 * written ; s.call.g = next.shot === "support" && next.target === "counsellor" ? 1 : 0; s.aside.g = k.aside * ASIDE;
    /* In the film all eight arrive one after another, each straight to its own place. */
    const all = film && s.film.x > 0.28, places = SLOTS[all ? orbs.length : chosen]!; let slot = 0; if (places.length) s.size.g = SIZES[places.length]!;
    orbs.forEach((o) => { if (!all && !o.on) return; const [x, y] = places[slot]!, a = (slot++ / places.length) * Math.PI * 2 + 0.6; o.a.g = a + Math.round((o.a.x - a) / (Math.PI * 2)) * Math.PI * 2; o.px.g = x; o.py.g = y; if (o.w.x < 0.02) { o.a.snap(); o.px.snap(); o.py.snap(); } });
    const author = next.shot === "reply" && shotChange && before.shot !== "travel" && (next.target === "mum" || next.target === "dad") && !first && !cutTo && !calm() ? next.target : null;
    if (shotChange) { swapTo = null; camWait = lidWait = 0; }
    if (film) { where = "middle"; flight = 1; }
    /* The answer comes from its parent's window. If the lantern is elsewhere it slips out of sight and appears there. */
    else if (author) { if (where === author && flight >= 1) bringBack(author); else { swapTo = author; swap = SWAP; } }
    else if (first && (next.shot === "travel" || next.shot === "parentSent") && next.target && !calm()) {
      fly(next.shot === "travel" ? "middle" : next.target, true); fly(placeFor(next), false);
    } else if (first || where !== placeFor(next) || before.shot === "film") {
      fly(placeFor(next), first || calm());
      /* Time for the letter to go in and the lid to shut on it before the lantern leaves. */
      if (before.shot === "review" && next.shot === "travel" && flight < 1) { flightTime = 2; flight = -(LETTER + 0.1) / flightTime; camWait = LETTER; lidWait = LETTER; s.lid.t = 0.16; }
    }
    const beat = clamp(Math.round(next.beat), 0, 3) as 0 | 1 | 2 | 3;
    /* People are never scaled: they stand at full size before the camera reaches them, and fade where they are when it leaves. */
    if (next.shot === "story") { s.walk.g = STORY_WALK[beat]; if (s.fig.x < 0.05 || first) { s.walk.snap(); if (before.shot === "threshold" || before.shot === "film") s.fig.snap(1); } }
    s.away.g = next.shot === "story" && beat === 2 && !narrow() ? ASIDE : 0;
    measure(); crop();
    if (change) { shotAge = first ? 9 : 0; aim(); }
    else if (film) aim();
    if (!ready) return;
    if (still || cutTo || (change && before.shot === "still")) {
      if (cutTo) { clearTimeout(fading); canvas.style.transition = "none"; canvas.style.opacity = "1"; snapUntil = performance.now() + 700; }
      settle(); render(); wake(); return;
    }
    if (calm()) {
      const beatMoved = film && filmStill(next.progress) !== filmStill(before.progress);
      if (change || beatMoved) crossfade(); else if (!film || next.feelings !== before.feelings) { settle(); render(); }
      return;
    }
    wake();
  }
  /** How much of a light is in the glass: its own, once it has arrived, or the one the film brings. */
  const weight = (o: (typeof orbs)[number], i: number) => Math.max(o.picked && o.hold <= 0 ? 1 : 0, dir.shot === "film" ? filmFeeling(s.film.x, i) : 0);
  /** Its own warm light gives way as soon as a feeling is inside. */
  const flame = (p: number) => filmEmber(p) * (orbs.some((o) => o.picked && o.hold <= 0) ? 0.2 : 1);
  function bringBack(p: Place) { fly(p, true); fly("middle", false); flightTime = 1.8; }
  function settle() {
    const p = calm() && dir.shot === "film" ? filmStill(s.film.g) : s.film.g; s.film.x = p; s.film.v = 0;
    swap = camWait = lidWait = 0; swapTo = null; orbs.forEach((o, i) => { o.hold = 0; o.w.g = weight(o, i); o.fly.snap(); });
    if (dir.shot === "film") { s.tod.g = filmTod(p) + turn * 3; s.lid.g = filmLid(p); s.ember.g = flame(p); s.fig.g = filmChild(p); orbs.forEach((o, i) => { o.w.g = weight(o, i); }); filmLantern(p, want); pos.copy(want); prev.copy(want); }
    else { flight = 1; want.copy(PLACES[where]); pos.copy(want); prev.copy(want); }
    yaw = 0; aim(); windows(true); s.flash.g = 0; s.tiltX.g = s.tiltZ.g = 0; faceGoal();
    sAll.forEach((q) => { if (q !== s.film) q.snap(); }); camAll.forEach((q) => q.snap());
    orbs.forEach((o) => { o.w.snap(); o.a.snap(); o.px.snap(); o.py.snap(); }); shotAge = 9;
  }
  let fading = 0;
  function crossfade() {
    clearTimeout(fading); canvas.style.transition = "opacity 140ms linear"; canvas.style.opacity = "0";
    fading = window.setTimeout(() => { if (disposed || lost) return; settle(); render(); canvas.style.transition = "opacity 220ms linear"; canvas.style.opacity = "1"; }, 150);
  }
  /** Beat 4: up from the middle, past Mum's window, past Dad's, and home again. Equal height, distance and time at each.
      On the way home it never comes lower than `floor`, which carries it over the child's head. */
  function filmLantern(p: number, out: Vector3) {
    const k = visit(p), floor = (1.15 - 0.2 * filmMeet(p)) * smooth(0.8, 0.84, p); if (k <= 0 || k >= 1) { out.copy(REST.middle); out.y += floor; return out; }
    const sway = filmSway(p), lift = smooth(0, 0.14, k) * smooth(1, 0.86, k);
    return out.set(sway * 3.5, REST.middle.y + Math.max(floor, lift * (1.35 + 0.55 * Math.cos(k * Math.PI * 4))), REST.middle.z + 0.25 * sway * sway);
  }
  function windows(done = false) {
    const k = lookFor(dir.shot).windows; let m = k, d = k;
    if (dir.shot === "film") { const near = (x: number) => Math.exp(-((pos.x - x) ** 2) * 0.9) * smooth(0.5, 1.15, pos.y), a = near(-3.5), b = near(3.5); m = 0.85 + 0.75 * a - 0.25 * b; d = 0.85 + 0.75 * b - 0.25 * a; if (s.film.x > 0.9) m = d = 0.85; }
    /* The house being pointed at answers. */
    else if (dir.shot === "support") { if (dir.target === "mum") m += 1.5; if (dir.target === "dad") d += 1.5; }
    else if (where !== "middle" && (done || flight > 0.84)) { if (where === "mum") m += 0.75; if (where === "dad") d += 0.75; }
    s.winMum.g = m; s.winDad.g = d;
  }
  const facing = [0.25, 0, -2.3, 0.3];
  function faceGoal() { s.face.g = facing[clamp(Math.round(dir.beat), 0, 3)]!; }

  /* ---------- frame ---------- */
  const tan = new Vector3(), glassAt = new Vector3(), inv = new Matrix4(), mix = new Color();
  const blend = (out: Color, k: keyof Palette, t: number) => { let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1]![0]) i++; const [from, a] = DAY[i]!, [until, b] = DAY[i + 1]!, w = (t - from) / (until - from), x = a[k], y = b[k]; out.r = x.r + (y.r - x.r) * w; out.g = x.g + (y.g - x.g) * w; out.b = x.b + (y.b - x.b) * w; };
  const halo = (i: number, x: number, y: number, z: number, size: number, c: Color, a: number) => { const p = haloPos.array, q = haloCol.array, j = i * 4; p[j] = x; p[j + 1] = y; p[j + 2] = z; p[j + 3] = size; q[j] = c.r; q[j + 1] = c.g; q[j + 2] = c.b; q[j + 3] = a; };

  function advance(dt: number) {
    time += dt; shotAge += dt;
    /* The film camera hugs the scroll; other changes glide in from wherever the camera is. */
    const film = dir.shot === "film", slow = film ? 0.06 + 0.75 * (1 - smooth(0, 2.2, shotAge)) : dir.shot === "feelings" ? 0.72 : 0.86;
    if (swap > 0) { swap = Math.max(0, swap - dt); if (swap <= SWAP / 2 && swapTo) { const p = swapTo; swapTo = null; bringBack(p); } }
    if (film) {
      /* A jump link can ask for the whole film at once; it then plays quickly instead of flashing past. */
      const from = s.film.x, most = dt * 1.1; s.film.step(dt);
      if (Math.abs(s.film.x - from) > most) { const way = Math.sign(s.film.x - from); s.film.x = from + way * most; s.film.v = way * 1.1; }
      s.tod.g = filmTod(s.film.x) + turn * 3; s.lid.g = filmLid(s.film.x); s.fig.g = filmChild(s.film.x); s.ember.g = flame(s.film.x);
      for (let i = 0; i < orbs.length; i++) orbs[i]!.w.g = weight(orbs[i]!, i);
      filmLantern(s.film.x, want); aim();
    } else if (flight < 1) {
      flight = Math.min(1, flight + dt / flightTime);
      const k = clamp(flight), t = k * k * k * (k * (k * 6 - 15) + 10), n = 1 - t;
      want.set(0, 0, 0).addScaledVector(from, n * n * n).addScaledVector(c1, 3 * n * n * t).addScaledVector(c2, 3 * n * t * t).addScaledVector(to, t * t * t);
      yaw = yawFrom + t * (yawTo - yawFrom); if (flight >= 1) yaw %= Math.PI * 2;
    } else want.copy(PLACES[where]);
    /* At rest the carrying ring faces the viewer. */
    if (flight >= 1) yaw += (Math.round(yaw / Math.PI) * Math.PI - yaw) * (1 - Math.exp(-dt * 3));
    pos.lerp(want, 1 - Math.exp(-dt * (film ? 3 + 15 * smooth(0.6, 2.2, shotAge) : 11)));
    const vx = (pos.x - prev.x) / dt, vz = (pos.z - prev.z) / dt; prev.copy(pos);
    s.tiltZ.g = clamp(vx * 0.07, -0.3, 0.3); s.tiltX.g = clamp(-vz * 0.05, -0.2, 0.2);
    windows();
    if (dir.shot === "story") { const w = Math.abs(s.walk.v); if (w > 0.03) s.face.g = Math.atan2(WALK.getTangentAt(clamp(s.walk.x), tan).x * Math.sign(s.walk.v), tan.z * Math.sign(s.walk.v)) * 0.85; else faceGoal(); walkPhase += w * dt * 52; }
    for (let i = 0; i < sAll.length; i++) if (sAll[i] !== s.film && !(lidWait > 0 && sAll[i] === s.lid)) sAll[i]!.step(dt);
    if (lidWait > 0 && (lidWait -= dt) <= 0) s.flash.v += 9; /* the letter is in: one pulse of light as the lid shuts */
    if (camWait > 0) camWait -= dt; else for (let i = 0; i < camAll.length; i++) camAll[i]!.step(dt, slow);
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i]!; o.fly.step(dt); o.hot.g = spots.hot === o.id && !o.picked ? 1 : 0; o.hot.step(dt); o.gx.step(dt); o.gy.step(dt);
      if (o.hold > 0) { o.hold -= dt; if (o.fly.x > ARRIVED) o.hold = 0; if (o.hold <= 0) { o.hold = 0; o.w.x = 0.55; o.w.g = 1; s.flash.v += 5; } }
      o.w.step(dt, film && !o.picked ? 0.12 : 0.3); o.a.step(dt); o.px.step(dt); o.py.step(dt);
    }
  }
  function busy() {
    if (shotAge < 0.3 || flight < 1 || swap > 0 || marbles.visible) return true;
    for (let i = 0; i < camAll.length; i++) if (camAll[i]!.moving) return true;
    for (let i = 0; i < sAll.length; i++) if (sAll[i]!.moving) return true;
    for (let i = 0; i < orbs.length; i++) { const o = orbs[i]!; if (o.hold > 0 || o.w.moving || o.a.moving || o.px.moving || o.py.moving) return true; }
    return pos.distanceToSquared(want) > 1e-5;
  }

  function pushUniforms() {
    const t = ((s.tod.x % 3) + 3) % 3, later = smooth(2.2, 3, t); /* later: from morning on to the next sunset */
    blend(u.uSkyTop.value, "top", t); blend(u.uSkyMid.value, "mid", t); blend(u.uSkyLow.value, "low", t); blend(u.uHorizon.value, "horizon", t); blend(u.uSun.value, "sun", t);
    blend(u.uAmbSky.value, "ambSky", t); blend(u.uAmbGround.value, "ambGround", t); blend(u.uFill.value, "fill", t); blend(u.uKey.value, "key", t); blend(u.uRim.value, "rim", t);
    u.uStars.value = smooth(-0.1, 0.8, t) * (1 - smooth(1.1, 1.7, t)) * 0.95; u.uMist.value = 0.26 + 0.14 * Math.min(t, 2) - 0.28 * later; u.uTime.value = time;
    u.uWin.value.set(s.winMum.x, s.winDad.x); u.uReach.value = s.reach.x + 0.9 * s.call.x;

    /* Both houses move out together. Only at Mum's door on wide windows does Dad's go alone, where a strip of it would show beside the paper. */
    const off = s.aside.x, offDad = off + s.away.x; u.uAside.value.set(off, offDad); homeMum.position.x = -off; homeDad.position.x = offDad;
    u.uWinPos.value[0]!.x = WINDOWS.mumLight.x - off; u.uWinPos.value[1]!.x = WINDOWS.dadLight.x + offDad;

    /* lantern */
    const seen = swap > 0 ? smooth(0, 1, Math.abs(swap / (SWAP / 2) - 1)) : 1; lantern.scale.setScalar(LANTERN_SCALE * Math.max(0.001, seen));
    const day = 1 - 0.35 * smooth(1.2, 2, t) * (1 - later), tilt = Math.sin(time * 1.3) * 0.006;
    lantern.position.copy(pos); lantern.rotation.set(s.tiltX.x, yaw + TURN, s.tiltZ.x + tilt);
    lid.position.set(0, 0.965 + s.lid.x * 0.36, 0); lid.rotation.set(-s.lid.x * 0.16, s.lid.x * 0.5, s.lid.x * 0.2);
    lantern.updateMatrixWorld(true);
    let sum = 0; mix.setRGB(0, 0, 0); const front = cam.yaw.x - yaw - TURN;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i]!, w = clamp(o.w.x), out = 1 - w, a = front + 0.08 * Math.sin(time * 0.5 + i * 1.3), e = u.uOrb.value[i]!;
      const x = o.px.x + Math.sin(out * 5 + i) * out * 0.26, z = Math.cos(out * 5 + i) * out * 0.26, y = o.py.x + 0.008 * Math.sin(time * 0.7 + i * 1.9) + Math.pow(out, 1.4) * 1.25;
      e.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a), w * (0.97 + 0.03 * Math.sin(time * 1.1 + i * 2.4)));
      sum += w; mix.r += o.color.r * w; mix.g += o.color.g * w; mix.b += o.color.b * w;
      glassAt.set(e.x, e.y, e.z).applyMatrix4(lantern.matrixWorld);
      halo(3 + i, glassAt.x, glassAt.y, glassAt.z, 0.62, o.color, o.picked ? 0 : smooth(0.04, 0.35, w) * smooth(0.985, 0.72, w) * 0.9 * seen);
    }
    const lit = clamp(sum), ember = Math.max(0, s.ember.x), breathe = 0.97 + 0.03 * Math.sin(time * 1.7) * Math.sin(time * 0.63 + 1);
    u.uOrb.value[8]!.set(0, 0.55, 0, clamp(ember * 1.1) * breathe);
    sum += ember; mix.r += AMBER.r * ember; mix.g += AMBER.g * ember; mix.b += AMBER.b * ember;
    if (sum > 0.001) mix.multiplyScalar(1 / sum); else mix.copy(AMBER);
    u.uLanCol.value.copy(mix); u.uFlash.value = s.flash.x; u.uOrbR.value = s.size.x;
    const power = (1 - Math.exp(-1.5 * sum)) * 1.12 * breathe * day * (1 + s.flash.x * 0.4 + s.call.x * 0.9) * seen; u.uLan.value = power;
    u.uLanYaw.value = yaw + TURN;
    for (let j = 0; j < POOL; j++) {
      const an = (j / POOL) * Math.PI * 2; let r = mix.r * 0.6, g = mix.g * 0.6, b = mix.b * 0.6, k = 0.6;
      for (let i = 0; i < orbs.length; i++) { const o = orbs[i]!, w = clamp(o.w.x); if (w < 0.01) continue; const q = w * 1.6 * Math.exp((Math.cos(an - o.a.x) - 1) * 6); r += o.color.r * q; g += o.color.g * q; b += o.color.b * q; k += q; }
      poolData[j * 4] = (r / k) * 255; poolData[j * 4 + 1] = (g / k) * 255; poolData[j * 4 + 2] = (b / k) * 255;
    }
    pool.needsUpdate = true;
    u.uLanPos.value.set(0, GLASS_Y, 0).applyMatrix4(lantern.matrixWorld);
    const L = u.uLanPos.value; halo(2, L.x, L.y, L.z, 2.8 + 0.5 * power, mix, power * (0.2 - 0.12 * lit)); halo(11, L.x, L.y, L.z, 8, mix, power * 0.075);
    const A = WINDOWS.mum, B = WINDOWS.dad, warm = u.uWarm.value; halo(0, A.x - off, A.y, A.z, 3.0 + s.winMum.x * 0.9, warm, s.winMum.x * 0.24 * day); halo(1, B.x + offDad, B.y, B.z, 3.0 + s.winDad.x * 0.9, warm, s.winDad.x * 0.24 * day);
    haloPos.needsUpdate = haloCol.needsUpdate = true;

    u.uMotes.value = 0.3 + 0.5 * smooth(0.1, 1, t) * (1 - smooth(1.3, 2, t)); u.uMoteCol.value.copy(AMBER).multiplyScalar(1.6);

    /* people */
    const f = clamp(s.fig.x), show = f > 0.02; sara.visible = mum.visible = dad.visible = show; const blobs = u.uBlob.value;
    blobs[0]!.set(pos.x, pos.y, pos.z, 0.46 * seen);
    if (show) {
      const film = dir.shot === "film"; people.uniforms.uFade!.value = f; elders.uniforms.uFade!.value = film ? f * filmParents(s.film.x) : f; mum.visible = dad.visible = elders.uniforms.uFade!.value > 0.02; const walk = clamp(Math.abs(s.walk.v) * 9);
      WALK.getPointAt(clamp(s.walk.x), tan); const y = 0.07; const meet = film ? filmMeet(s.film.x) : 0; if (film) { tan.copy(FILM_CHILD).lerp(FILM_MIDDLE, meet); tan.x += 0.5 * Math.sin(meet * Math.PI); tan.z += 0.25 * Math.sin(meet * Math.PI); }
      sara.position.set(tan.x, y + Math.abs(Math.sin(walkPhase)) * 0.07 * walk, tan.z); sara.rotation.set(0, film ? FILM_FACE * (1 - meet) : s.face.x, Math.sin(walkPhase) * 0.085 * walk + Math.sin(time * 1.2) * 0.008);
      mum.position.copy(DOORS.mum); dad.position.copy(DOORS.dad); mum.position.y = dad.position.y = 0.05; mum.position.x -= off; dad.position.x += offDad; if (film) { dad.position.copy(FILM_PARENT); mum.position.set(-FILM_PARENT.x, FILM_PARENT.y, FILM_PARENT.z); }
      mum.rotation.set(0, film ? 0.95 : 0.62, Math.sin(time * 0.9) * 0.01); dad.rotation.set(0, film ? -0.95 : -0.62, -Math.sin(time * 0.9) * 0.01);
      blobs[1]!.set(tan.x, y, tan.z, 0.38 * f); const e = elders.uniforms.uFade!.value as number; blobs[2]!.set(mum.position.x, 0.05, mum.position.z, 0.46 * e); blobs[3]!.set(dad.position.x, 0.05, dad.position.z, 0.46 * e);
    } else { blobs[1]!.w = blobs[2]!.w = blobs[3]!.w = 0; }

    /* camera */
    const breatheYaw = Math.sin(time * 0.17) * 0.006, yw = cam.yaw.x + s.px.x + breatheYaw, pt = cam.pitch.x + s.py.x + Math.sin(time * 0.13) * 0.003, D = Math.exp(cam.dist.x), cp = Math.cos(pt);
    camera.position.set(cam.x.x + Math.sin(yw) * cp * D, Math.max(0.5, cam.y.x + Math.sin(pt) * D), cam.z.x + Math.cos(yw) * cp * D);
    tan.set(cam.x.x, cam.y.x, cam.z.x); camera.lookAt(tan); u.uFocus.value = D;
    /* Wide views keep nearly everything sharp; the closer the camera, the shallower the focus. */
    /* In the story the child stands nearer than the lantern: the focus moves towards her and deepens, so both are sharp. */
    const tale = dir.shot === "film" ? 0 : f * (1 - clamp(s.aside.x / ASIDE));
    view.focus = D - 0.9 * tale; view.lens = (0.35 + 2.1 * smooth(16, 6, D) * (1 - 0.45 * clamp((s.film.x - 1) * 4) * (dir.shot === "film" ? 1 : 0))) * (1 - 0.6 * tale); view.time = time; view.sun = 0.42 - 0.38 * smooth(0.3, 1, t) + 0.36 * smooth(1.2, 2, t) * (1 - 0.1 * later); view.sunTint.copy(u.uHorizon.value).lerp(u.uSun.value, 0.35);
    camera.near = Math.max(0.3, D * 0.1);
    camera.fov = cam.fov.x; camera.aspect = cam.rw.x / cam.rh.x; camera.setViewOffset(cam.rw.x, cam.rh.x, -cam.rl.x, -cam.rt.x, W, H);
    frame.visible = dir.shot === "film" && !opt.pose;
    if (frame.visible) {
      const d = D * 0.17, half = Math.tan((camera.fov * Math.PI) / 360) * d, wide = (half * W) / H, open = 1 + 0.9 * (1 - smooth(0.05, 0.17, s.film.x)) + 0.5 * smooth(0.3, 0.5, s.film.x) * (1 - smooth(0.52, 0.66, s.film.x)) + smooth(1, 1.2, s.film.x) * 0.6, size = half * Math.min(1, 0.22 + (0.5 * W) / H);
      frame.position.copy(camera.position); frame.quaternion.copy(camera.quaternion);
      nearL.scale.setScalar(size); nearR.scale.set(-size, size, size); nearL.position.set(-wide * open, half * open, -d); nearR.position.set(wide * open, half * open, -d); nearL.rotation.z = Math.sin(time * 0.5) * 0.012; nearR.rotation.z = -Math.sin(time * 0.5 + 0.6) * 0.012;
    }
    camera.updateMatrixWorld(); u.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    pushMarbles(D);
    u.uCamLocal.value.copy(camera.position).applyMatrix4(inv.copy(glass.matrixWorld).invert());
    lanternAt.on = ready && active && dir.shot !== "still"; 
    const seenAt = (x: number, y: number) => { tan.set(x, y, 0).applyMatrix4(lantern.matrixWorld).project(camera); tan.x = (tan.x * 0.5 + 0.5) * W; tan.y = (0.5 - tan.y * 0.5) * H; return tan; };
    lanternAt.lid = seenAt(0, 0.955 + s.lid.x * 0.36).y; lanternAt.rim = seenAt(0, 0.97).y; const side = Math.hypot(tan.x - seenAt(0.36, 0.97).x, 0); lanternAt.x = seenAt(0, GLASS_Y).x; lanternAt.y = tan.y; lanternAt.width = side * 2;
  }
  /** Every feeling that waits outside stands exactly where its button is, and travels over the rim into the glass when it is chosen. */
  const way = new Vector3(), over = new Vector3(), home = new Vector3(), pointer = { x: -1, y: -1 };
  function pushMarbles(D: number) {
    const show = clamp(spots.show); let any = false; const tanV = Math.tan((camera.fov * Math.PI) / 360), depth = D * 0.985, perPx = (2 * tanV * depth) / cam.rh.x, a = cam.yaw.x - yaw - TURN;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i]!, at = spots.read?.(o.id); if (at) { o.x = at.x; o.y = at.y; o.r = at.r; }
      o.seen = at ? show : o.seen * 0.8; const f = clamp(o.fly.x), left = o.picked || f > 0.02 ? 1 - smooth(ARRIVED - 0.03, ARRIVED + 0.06, f) : 1, size = o.r * perPx * o.seen * left, j = i * 4;
      if (size < 0.002 || !o.r) { mPos.array[j + 3] = 0; haloCol.array[(12 + i) * 4 + 3] = 0; continue; }
      any = true; const bob = calm() ? 0 : Math.sin(time * 0.9 + i * 1.7) * 0.016 * (1 - f);
      way.set((((o.x - cam.rl.x) / cam.rw.x) * 2 - 1) * tanV * camera.aspect * depth, (1 - ((o.y - cam.rt.x) / cam.rh.x) * 2) * tanV * depth + bob, -depth).applyMatrix4(camera.matrixWorld);
      home.set(o.px.x * Math.cos(a), o.py.x, -o.px.x * Math.sin(a)).applyMatrix4(lantern.matrixWorld);
      over.copy(home); over.y += 0.95; over.x += (way.x - home.x) * 0.25; const n = 1 - f, r = size * (1 - 0.62 * f) * (1 + 0.13 * o.hot.x);
      way.multiplyScalar(n * n).addScaledVector(over, 2 * n * f).addScaledVector(home, f * f);
      mPos.array.set([way.x, way.y, way.z, r], j);
      const look = pointer.x >= 0 && f < 0.1, gx = (look ? pointer.x : lanternAt.x) - o.x, gy = o.y - (look ? pointer.y : lanternAt.y), g = 1 / Math.max(110, Math.hypot(gx, gy)); o.gx.g = gx * g; o.gy.g = gy * g;
      const wink = (time * 0.31 + i * 0.377) % 1, blink = calm() ? 1 : 1 - smooth(0.965, 0.98, wink) * (1 - smooth(0.985, 1, wink)) * 0.92;
      mMore.array.set([o.gx.x, o.gy.x, blink, FACES[o.id]![4]], j); mCol.array[j + 3] = 1 + 0.22 * o.hot.x + 0.3 * f;
      halo(12 + i, way.x, way.y, way.z, r * 5.2, o.color, (0.3 + 0.3 * o.hot.x + 0.5 * f) * Math.min(1, o.seen));
    }
    marbles.visible = any; if (any) mPos.needsUpdate = mCol.needsUpdate = mMore.needsUpdate = true;
  }
  const view = { focus: 20, lens: 0, sunDir: SUN_DIR, sunTint: new Color(), sun: 1, time: 0 };
  function render() { if (disposed || lost || W < 2 || H < 2) return; pushUniforms(); if (u.uAside.value.distanceTo(shadowAt) > 0.02 || shadowSara !== (dir.shot === "film")) drawShadow(); renderer.info.reset(); lens.render(root, camera, view); drawn++; }

  /** One second of frames at a time. Two slow seconds draw the world smaller. If that does not help, size was not the reason (a phone saving battery holds every page at 30 frames a second),
      so the full size comes back and that pace counts as normal. If nothing helps and it is hopeless, the pictures take over. A drop that is no longer needed is taken back, twice at most. */
  function judge(avg: number, now: number) {
    frames = spent = 0;
    const set = (to: number) => { tier = to; slow = well = 0; holdUntil = now + 600; resize(); };
    if (trial) {
      const was = trial; trial = null;
      if (avg > was.avg * 0.85) { if (avg <= 60) { pace = avg; set(was.tier); return; } tier = 2; slow = Math.max(slow, 1); }
    }
    const t = tiers(), lowest = t[tier]! <= t[2]!, limit = lowest ? 60 : Math.max(23, pace * 1.35);
    slow = avg > limit ? slow + (!lowest && avg > 60 ? 2 : 1) : 0; well = avg < Math.max(18.5, pace * 1.1) ? well + 1 : 0;
    if (tier > 0 && well >= 12 && raised < 2) { raised++; set(tier - 1); return; }
    if (slow < 2) return;
    if (lowest) { dispose(); opt.onTooSlow(); return; }
    trial = { tier, avg }; if (avg > 60) tier = 2; else lower();
    set(tier);
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const gap = now - tick; tick = now;
    if (now - fpsAt > 1000) { fps = Math.round((drawn * 1000) / (now - fpsAt)); drawn = 0; fpsAt = now; }
    if (gap > 0 && now > resumeAt + 600) {
      const cost = Math.min(gap, 1000); ema += (cost - ema) * 0.05;
      if (now > holdUntil) { frames++; spent += cost; if (spent >= 1000 && frames >= 4) judge(spent / frames, now); }
      if (disposed) return;
    }
    const since = now - last, moving = busy();
    /* 30 frames a second at rest; in motion every frame up to 120 Hz, every other one on faster screens. */
    if (since < (moving ? 7 : 30)) return;
    last = now; advance(Math.min(0.05, Math.max(0.001, since / 1000))); render();
    if (dir.shot === "still") sleep();
  }
  const allowed = () => active && ready && !disposed && !lost && !document.hidden;
  function wake() {
    if (raf || !allowed() || calm() || dir.shot === "still") return;
    const now = performance.now(); last = tick = resumeAt = fpsAt = now; drawn = 0; frames = spent = 0; running = true; raf = requestAnimationFrame(loop);
  }
  function sleep() { cancelAnimationFrame(raf); raf = 0; running = false; }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (w < 2 || h < 2) return;
    const crossed = (w < 900) !== (W < 900), was = W; W = w; H = h;
    renderer.setPixelRatio(density()); renderer.setSize(W, H, false); lens.resize(W * dpr(), H * dpr(), canvas.width, canvas.height, tier < 2); u.uPx.value = dpr();
    sheetTop = sheet ? sheet.offsetTop : 0; strip = H; cut(H); crop(); aim(); for (const q of [cam.rl, cam.rt, cam.rw, cam.rh, cam.dist, cam.fov]) q.snap(); if (crossed || was < 2) camAll.forEach((q) => q.snap());
    if (ready && allowed()) render();
  }

  /* ---------- wiring ---------- */
  const off: (() => void)[] = [];
  const on = (t: EventTarget, e: string, f: (ev: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f as EventListener, o); off.push(() => t.removeEventListener(e, f as EventListener)); };
  const calmChanged = () => { if (!ready) return; if (calm()) { sleep(); settle(); render(); } else { apply(bus.get(), false); wake(); } };
  on(document, "visibilitychange", () => { if (document.hidden) sleep(); else if (allowed()) { render(); wake(); } });
  on(canvas, "webglcontextlost", (e: Event) => { e.preventDefault(); lost = true; lanternAt.on = false; sleep(); opt.onLost(); });
  on(canvas, "webglcontextrestored", () => { lost = false; drawShadow(); render(); opt.onRestored(); wake(); });
  on(osCalm, "change", calmChanged); off.push(motion.subscribe(calmChanged));
  spots.changed = () => { if (ready && calm() && !disposed) render(); }; off.push(() => { spots.changed = null; });
  on(window, "pointermove", (e: PointerEvent) => { if (!hover.matches || calm()) return; pointer.x = e.clientX; pointer.y = e.clientY; s.px.g = -(e.clientX / window.innerWidth - 0.5) * 0.05; s.py.g = (e.clientY / window.innerHeight - 0.5) * 0.022; }, { passive: true });
  let dots: MediaQueryList | null = null;
  const watchDensity = () => { dots?.removeEventListener("change", watchDensity); dots = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`); dots.addEventListener("change", watchDensity); if (ready) resize(); };
  watchDensity(); off.push(() => dots?.removeEventListener("change", watchDensity));
  const observer = new ResizeObserver(resize); observer.observe(host); off.push(() => observer.disconnect(), () => sheets.disconnect());

  function dispose() {
    if (disposed) return; disposed = true; lanternAt.on = false; sleep(); clearTimeout(fading); clearTimeout(stripTimer); off.forEach((f) => f());
    trash.forEach((x) => x.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
  }
  const api: World = {
    setActive(v) { if (active === v) return; active = v; canvas.style.visibility = v ? "visible" : "hidden"; if (v) { if (ready) { resize(); wake(); } } else { lanternAt.on = false; sleep(); } },
    /** The page hides the picture: finish the move in progress, then hold the last frame. */
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, dpr: renderer.getPixelRatio(), scale: Math.round(dpr() * 100) / 100, fps: running ? fps : 0, avgFrameMs: Math.round(ema * 10) / 10, running, eye: camera.position.toArray(), lantern: pos.toArray() }),
    dispose,
  };

  try {
    canvas.style.opacity = "0"; host.appendChild(canvas); active = true;
    resize(); off.push(bus.subscribe((d) => apply(d, !ready))); settle();
    if (dir.shot === "travel" || dir.shot === "parentSent") apply(bus.get(), true);
    drawShadow(); pushUniforms();
    await renderer.compileAsync(root, camera);
    if (cancelled()) { dispose(); return null; }
    ready = true; apply(bus.get(), true); if (dir.shot !== "travel" && dir.shot !== "parentSent") settle(); render();
    if (broken) throw new Error("shader");
    await new Promise((r) => requestAnimationFrame(r));
    if (cancelled()) { dispose(); return null; }
    /* The film opens on a poster of itself, so a short plain fade cannot be seen. */
    const film = dir.shot === "film";
    render(); canvas.style.transition = film ? "opacity 350ms linear" : "opacity 900ms cubic-bezier(0.16, 1, 0.3, 1)"; canvas.style.opacity = "1"; opt.onReady(film ? 400 : 950); wake();
  } catch (e) { dispose(); throw e; }
  return api;
}
