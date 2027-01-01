import { BufferAttribute, BufferGeometry, Camera, Color, DepthTexture, HalfFloatType, LinearFilter, Mesh, NearestFilter, NoBlending, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";

/**
 * The lens. The world is drawn once in open light values; here it gets focus, bloom, shafts of low sun and one film grade.
 * Everything soft happens at half size or smaller, so the whole lens costs about as much as one more full-screen layer.
 */
const VERTEX = /* glsl */ `varying vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Opens the folded highlights again (see FINISH in shaders.ts). */
const OPEN = /* glsl */ `vec3 unfold(vec3 c) { float m = max(c.r, max(c.g, c.b)); return m <= 1.0 ? c : c * (1.0 / (2.0 - min(m, 1.9)) / m); }`;
const AWAY = /* glsl */ `uniform highp sampler2D uDepth; uniform vec2 uClip; uniform float uFocus;
float away(float z) { float n = z * 2.0 - 1.0; return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - n * (uClip.y - uClip.x)); }`;
/** Half size. Alpha keeps how far out of focus a point is: below a half in front of the sharp plane, above it behind. */
const HALF = /* glsl */ `
varying vec2 vU; uniform sampler2D uScene; uniform vec2 uTexel; uniform float uLens; ${AWAY}${OPEN}
void main() {
  vec3 c = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * uTexel;
    vec3 s = unfold(texture2D(uScene, vU + o).rgb); float k = 1.0 / (1.0 + max(s.r, max(s.g, s.b)));
    c += s * k; w += k;
  }
  float d = away(texture2D(uDepth, vU).r);
  gl_FragColor = vec4(c / w, 0.5 + 0.5 * clamp((d - uFocus) / d * uLens, -1.0, 1.0));
}`;

/** A round aperture: points on a golden spiral. What is near the lens spreads over everything; what is far never spreads over something sharp. */
const BLUR = /* glsl */ `
varying vec2 vU; uniform sampler2D uHalf; uniform vec2 uTexel; uniform float uSize;
void main() {
  vec4 here = texture2D(uHalf, vU); vec3 c = here.rgb; float own = abs(here.a * 2.0 - 1.0), w = 1.0, a = here.a < 0.5 ? own : 0.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.9;
  for (int i = 1; i < 26; i++) {
    float r = sqrt(float(i) / 25.0), t = float(i) * 2.39996 + turn;
    vec4 s = texture2D(uHalf, vU + vec2(cos(t), sin(t)) * r * uSize * uTexel);
    float q = s.a * 2.0 - 1.0, near = step(q, -0.12), spread = near > 0.5 ? -q : min(q < 0.0 ? -q : q, own);
    float k = smoothstep(r - 0.22, r + 0.12, spread);
    c += s.rgb * k; w += k; a = max(a, near * -q * k * 0.9);
  }
  gl_FragColor = vec4(c / w, a);
}`;

const DOWN = /* glsl */ `
varying vec2 vU; uniform sampler2D uFrom; uniform vec2 uTexel; uniform float uCut;
void main() {
  vec3 c = texture2D(uFrom, vU).rgb * 4.0;
  c += texture2D(uFrom, vU + uTexel).rgb + texture2D(uFrom, vU - uTexel).rgb + texture2D(uFrom, vU + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(uFrom, vU + vec2(-uTexel.x, uTexel.y)).rgb;
  c /= 8.0;
  float m = max(c.r, max(c.g, c.b)); c *= uCut > 0.0 ? smoothstep(uCut, uCut * 3.0, m) : 1.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = /* glsl */ `
varying vec2 vU; uniform sampler2D uFrom, uBase; uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; c += texture2D(uFrom, vU + vec2(cos(a), sin(a)) * uTexel * 1.4).rgb; }
  gl_FragColor = vec4(texture2D(uBase, vU).rgb + c / 8.0, 1.0);
}`;

/** Light that reaches the lens between the leaves: only open sky gives any, so trees and roofs cut it into shafts. */
const SHAFTS = /* glsl */ `
varying vec2 vU; uniform sampler2D uHalf; uniform highp sampler2D uDepth; uniform vec3 uSunAt; uniform float uAspect;
void main() {
  vec2 step1 = (uSunAt.xy - vU) / 30.0, p = vU + step1 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0, k = 1.0;
  for (int i = 0; i < 30; i++) {
    vec2 d = (p - uSunAt.xy) * vec2(uAspect, 1.0);
    sum += step(0.99999, texture2D(uDepth, p).r) * exp(-dot(d, d) * 7.0) * k; k *= 0.968; p += step1;
  }
  gl_FragColor = vec4(vec3(sum / 19.0), 1.0);
}`;

const GRADE = /* glsl */ `
varying vec2 vU; uniform sampler2D uScene, uSoft, uBloom, uShaft; uniform vec2 uTexel; ${AWAY}${OPEN} uniform vec3 uSunTint; uniform float uSunAmount, uAspect, uBloomAmount, uGrainAt, uLens, uDim, uSharp; uniform vec2 uStep;
/* The world may be drawn larger or smaller than the screen, but this pass always fills the screen's own pixels. Larger: every pixel takes the mean of what it covers.
   Smaller: a Catmull-Rom curve instead of the browser's stretching. Then contrast is given back to the fine edges, less where it is already strong, so nothing gets a halo. */
vec3 clean(vec2 p) {
  vec3 c, n, s, e, w; vec2 size = 1.0 / uTexel;
  if (uStep.x > uTexel.x * 1.02) { vec2 o = uStep * 0.25; c = (texture2D(uScene, p + o).rgb + texture2D(uScene, p - o).rgb + texture2D(uScene, p + vec2(o.x, -o.y)).rgb + texture2D(uScene, p + vec2(-o.x, o.y)).rgb) * 0.25; }
  else if (uStep.x < uTexel.x * 0.98) {
    vec2 q = p * size, t1 = floor(q - 0.5) + 0.5, f = q - t1, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
    vec2 a = (t1 - 1.0) * uTexel, b = (t1 + w2 / w12) * uTexel, d = (t1 + 2.0) * uTexel;
    float k0 = w12.x * w0.y, k1 = w0.x * w12.y, k2 = w12.x * w12.y, k3 = w3.x * w12.y, k4 = w12.x * w3.y;
    c = max((texture2D(uScene, vec2(b.x, a.y)).rgb * k0 + texture2D(uScene, vec2(a.x, b.y)).rgb * k1 + texture2D(uScene, b).rgb * k2 + texture2D(uScene, vec2(d.x, b.y)).rgb * k3 + texture2D(uScene, vec2(b.x, d.y)).rgb * k4) / (k0 + k1 + k2 + k3 + k4), 0.0);
  } else c = texture2D(uScene, p).rgb;
  vec2 r = max(uTexel, uStep);
  n = texture2D(uScene, p + vec2(0.0, r.y)).rgb; s = texture2D(uScene, p - vec2(0.0, r.y)).rgb; e = texture2D(uScene, p + vec2(r.x, 0.0)).rgb; w = texture2D(uScene, p - vec2(r.x, 0.0)).rgb;
  vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
  vec3 k = -uSharp * sqrt(clamp(min(lo, 2.0 - hi) / max(hi, 1e-4), 0.0, 1.0));
  return clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), lo, hi);
}
void main() {
  vec3 c = unfold(clean(vU));
  /* What lies behind is judged at full size, so nothing sharp wears a soft outline. What is near the lens spreads, and that comes from the blur itself. */
  if (uLens > 0.0) { vec2 e = uTexel * 2.0; vec4 soft = (texture2D(uSoft, vU + e) + texture2D(uSoft, vU - e) + texture2D(uSoft, vU + vec2(e.x, -e.y)) + texture2D(uSoft, vU + vec2(-e.x, e.y))) * 0.25; float d = away(texture2D(uDepth, vU).r); c = mix(c, soft.rgb, smoothstep(0.06, 0.4, max(soft.a, clamp((d - uFocus) / d * uLens, 0.0, 1.0)))); }
  float shaft = 0.0; for (int i = 0; i < 4; i++) shaft += texture2D(uShaft, vU + (vec2(float(i & 1), float(i >> 1)) - 0.5) * uTexel * 5.0).r;
  c += texture2D(uBloom, vU).rgb * uBloomAmount + uSunTint * shaft * 0.25 * uSunAmount;
  vec2 q = (vU - 0.5) * vec2(mix(1.0, uAspect, 0.45), 1.0); c *= mix(1.0, smoothstep(1.05, 0.18, length(q)), 0.5) * uDim;
  /* Film curve: a soft toe, a long shoulder. Shadows lean violet, lights lean amber. */
  c = max(c, 0.0) * 0.8; c = (c * (2.51 * c + 0.12)) / (c * (2.43 * c + 0.68) + 0.14);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.12); c *= mix(vec3(0.95, 0.94, 1.09), vec3(1.035, 1.0, 0.955), smoothstep(0.02, 0.55, l));
  c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uGrainAt * vec2(17.0, 59.0), vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(c + (n - 0.5) * mix(0.016, 0.005, l), 1.0);
}`;

export interface Lens {
  /** The size the world is drawn at, and the size of the canvas it ends up on. */
  resize(w: number, h: number, outW: number, outH: number, focusBlur: boolean): void;
  /** Only the top `rows` pixels of the picture are seen: nothing below them is drawn. */
  crop(rows: number, all: number): void;
  render(scene: Scene, camera: Camera & { near: number; far: number }, look: { focus: number; lens: number; sunDir: Vector3; sunTint: Color; sun: number; time: number }): void;
  dispose(): void;
}

export function createLens(renderer: WebGLRenderer): Lens {
  const type = HalfFloatType, soft = { type, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false } as const;
  const depth = new DepthTexture(1, 1, UnsignedIntType); depth.minFilter = depth.magFilter = NearestFilter;
  const open = new WebGLRenderTarget(1, 1, { type, samples: 4, depthTexture: depth, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const half = new WebGLRenderTarget(1, 1, soft), blurred = new WebGLRenderTarget(1, 1, soft), shaft = new WebGLRenderTarget(1, 1, soft);
  const downs = Array.from({ length: 5 }, () => new WebGLRenderTarget(1, 1, soft)), ups = Array.from({ length: 4 }, () => new WebGLRenderTarget(1, 1, soft));
  const tri = new BufferGeometry(); tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const stage = new Scene(), eye = new Camera(), quad = new Mesh(tri); quad.frustumCulled = false; stage.add(quad);
  const make = (fragmentShader: string, uniforms: Record<string, IUniform>) => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
  const v = (value: unknown = null) => ({ value });
  const mHalf = make(HALF, { uScene: v(open.texture), uDepth: v(depth), uTexel: v(new Vector2()), uClip: v(new Vector2()), uFocus: v(10), uLens: v(0) });
  const mBlur = make(BLUR, { uHalf: v(half.texture), uTexel: v(new Vector2()), uSize: v(8) });
  const mDown = make(DOWN, { uFrom: v(), uTexel: v(new Vector2()), uCut: v(0) }), mUp = make(UP, { uFrom: v(), uBase: v(), uTexel: v(new Vector2()) });
  const mShaft = make(SHAFTS, { uHalf: v(half.texture), uDepth: v(depth), uSunAt: v(new Vector3()), uAspect: v(1) });
  const mGrade = make(GRADE, { uScene: v(open.texture), uDepth: v(depth), uClip: v(new Vector2()), uFocus: v(10), uSoft: v(blurred.texture), uBloom: v(ups[0]!.texture), uShaft: v(shaft.texture), uTexel: v(new Vector2()), uSunTint: v(new Color()), uSunAmount: v(0), uAspect: v(1), uBloomAmount: v(0.16), uGrainAt: v(0), uLens: v(0), uDim: v(1), uSharp: v(0.1), uStep: v(new Vector2()) });
  const all = [open, half, blurred, shaft, ...downs, ...ups];
  const at = new Vector3(), forward = new Vector3();
  let W = 1, H = 1, focusBlur = true;
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, eye); };
  const texel = (m: ShaderMaterial, t: { width: number; height: number }) => (m.uniforms.uTexel!.value as Vector2).set(1 / t.width, 1 / t.height);
  return {
    resize(w, h, outW, outH, blur) {
      (mGrade.uniforms.uStep!.value as Vector2).set(1 / Math.max(1, outW), 1 / Math.max(1, outH));
      W = Math.max(2, Math.floor(w)); H = Math.max(2, Math.floor(h)); focusBlur = blur;
      const n = (k: number) => [Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k))] as const;
      open.setSize(W, H); half.setSize(...n(2)); blurred.setSize(...n(2)); shaft.setSize(...n(4));
      downs.forEach((t, i) => t.setSize(...n(4 << i))); ups.forEach((t, i) => t.setSize(...n(4 << i)));
      open.scissor.set(0, 0, W, H); open.scissorTest = false;
    },
    crop(rows, whole) { const cut = rows < whole; open.scissorTest = cut; if (cut) open.scissor.set(0, Math.floor(H * (1 - rows / whole)), W, Math.ceil(H * rows / whole)); },
    render(scene, camera, look) {
      renderer.setRenderTarget(open); renderer.clear(); renderer.render(scene, camera);
      const g = mGrade.uniforms, h = mHalf.uniforms; const lens = focusBlur ? look.lens : 0;
      h.uFocus!.value = look.focus; h.uLens!.value = lens; (h.uClip!.value as Vector2).set(camera.near, camera.far); texel(mHalf, open); pass(mHalf, half); g.uFocus!.value = look.focus; (g.uClip!.value as Vector2).set(camera.near, camera.far);
      if (lens > 0) { mBlur.uniforms.uSize!.value = half.height * 0.0145; texel(mBlur, half); pass(mBlur, blurred); }
      downs.forEach((t, i) => { const from = i ? downs[i - 1]! : half; mDown.uniforms.uFrom!.value = from.texture; mDown.uniforms.uCut!.value = i ? 0 : 0.85; texel(mDown, from); pass(mDown, t); });
      for (let i = ups.length - 1; i >= 0; i--) { const from = i === ups.length - 1 ? downs[i + 1]! : ups[i + 1]!; mUp.uniforms.uFrom!.value = from.texture; mUp.uniforms.uBase!.value = downs[i]!.texture; texel(mUp, from); pass(mUp, ups[i]!); }
      /* The sun is far away: only its direction counts, and it gives nothing once it is behind the camera. */
      at.copy(look.sunDir).multiplyScalar(300).add(camera.position).project(camera); camera.getWorldDirection(forward);
      const amount = look.sun * Math.max(0, forward.dot(look.sunDir)) * Math.max(0, 1 - Math.max(0, Math.max(Math.abs(at.x), Math.abs(at.y)) - 1) / 0.8);
      if (amount > 0.004) { (mShaft.uniforms.uSunAt!.value as Vector3).set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, 0); mShaft.uniforms.uAspect!.value = W / H; pass(mShaft, shaft); }
      g.uSunAmount!.value = amount > 0.004 ? amount : 0; (g.uSunTint!.value as Color).copy(look.sunTint); g.uAspect!.value = W / H; g.uLens!.value = lens; g.uGrainAt!.value = Math.floor(look.time * 24) % 7; texel(mGrade, open);
      pass(mGrade, null);
    },
    dispose() { all.forEach((t) => t.dispose()); depth.dispose(); tri.dispose(); [mHalf, mBlur, mDown, mUp, mShaft, mGrade].forEach((m) => m.dispose()); },
  };
}
