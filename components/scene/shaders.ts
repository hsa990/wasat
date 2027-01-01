/** GLSL for the diorama. One lighting model is shared by everything solid, so clay, leaves and brass sit in one world. */

export const ORBS = 9;

const SKY = /* glsl */ `
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uHorizon, uSun;
vec3 sky(vec3 d) {
  float e = d.y;
  vec3 c = mix(uHorizon, uSkyLow, smoothstep(-0.005, 0.055, e));
  c = mix(c, uSkyMid, smoothstep(0.035, 0.115, e));
  c = mix(c, uSkyTop, smoothstep(0.085, 0.25, e));
  float back = max(0.0, -d.z);
  /* The sun itself has just gone behind the hills: a tight core of light and a wide breath around it. */
  return c + uSun * back * (exp(-(d.x * d.x * 7.0 + (e - 0.02) * (e - 0.02) * 60.0)) + 1.2 * exp(-(d.x * d.x * 60.0 + (e - 0.03) * (e - 0.03) * 260.0)));
}`;

/** Everything is drawn in open light values. What is brighter than 1 is folded into 1..2, so the smoothing of edges is not won by the brightest sample; post.ts unfolds it. */
const FINISH = /* glsl */ `vec3 finish(vec3 c) { c = max(c, 0.0); float m = max(c.r, max(c.g, c.b)); return m <= 1.0 ? c : c * ((2.0 - 1.0 / m) / m); }`;

export const clayVertex = /* glsl */ `
attribute vec4 aCol, aMat;
uniform float uTime;
uniform mat4 uShadowMatrix;
varying vec3 vP, vN, vL, vLN; varying vec4 vC, vM, vS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float s = aMat.x;
  w.x += s * (sin(uTime * 0.9 + w.x * 0.5 + w.z * 0.6) * 0.055 + sin(uTime * 2.1 + w.x * 1.9 + w.y * 1.3) * 0.016);
  w.z += s * sin(uTime * 1.1 + w.x * 0.7 + w.y * 0.8) * 0.035;
  vP = w.xyz; vL = position; vLN = normal.xyz;
  vN = normalize(mat3(modelMatrix) * normal.xyz);
  vC = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vM = aMat;
  vS = uShadowMatrix * vec4(w.xyz + vN * 0.05, 1.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const clayFragment = /* glsl */ `
precision highp sampler2DShadow;
varying vec3 vP, vN, vL, vLN; varying vec4 vC, vM, vS;
#ifdef FADE
uniform float uFade;
#endif
uniform vec3 uAmbSky, uAmbGround, uFill, uKey, uRim, uWarm, uFillDir, uKeyDir;
uniform vec3 uWinPos[2]; uniform vec3 uWinDir[2]; uniform vec2 uWin;
uniform vec3 uLanPos, uLanCol; uniform float uLan, uReach, uLanYaw, uFocus;
uniform vec4 uBlob[4];
uniform sampler2D uPool, uGrain; uniform sampler2DShadow uShadow;
${SKY}${FINISH}
float shadow() {
  vec3 s = vS.xyz / vS.w;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  s.z -= 0.0012;
  const float r = 3.4 / 2048.0;
  float a = texture(uShadow, s) * 2.0 + texture(uShadow, s + vec3(r, r * 0.4, 0.0)) + texture(uShadow, s + vec3(-r * 0.4, r, 0.0))
    + texture(uShadow, s + vec3(-r, -r * 0.4, 0.0)) + texture(uShadow, s + vec3(r * 0.4, -r, 0.0));
  vec2 e = min(s.xy, 1.0 - s.xy);
  return mix(1.0, a / 6.0, smoothstep(0.0, 0.08, min(e.x, e.y)));
}
void main() {
#ifdef FADE
  /* A fine, even pattern of gaps: people fade without ever being see-through or changing size. */
  if (uFade < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;
#endif
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  /* Pressed-clay grain: one lookup gives tone and a slight dent in the surface. */
  vec3 ln = abs(vLN);
  vec2 guv = ln.y > 0.6 ? vL.xz : (ln.x > ln.z ? vL.zy : vL.xy);
  float far = clamp((uFocus * 1.6 - distance(cameraPosition, vP)) / uFocus, 0.0, 1.0);
  vec3 g = (texture2D(uGrain, guv * 0.55).rgb - 0.5) * far;
  float metal = vM.y, leaf = vM.w;
  N = normalize(N + vec3(g.y, 0.0, g.z) * 0.34 * (1.0 - leaf) * (1.0 - metal * 0.7));
  vec3 albedo = vC.rgb * (1.0 + g.x * 0.34 * (1.0 - metal * 0.4));
  float ao = vC.a;
  for (int i = 0; i < 4; i++) {
    vec3 d = vP - uBlob[i].xyz; float r = uBlob[i].w;
    ao *= 1.0 - 0.62 * exp(-dot(d.xz, d.xz) / (r * r + 1e-4)) * smoothstep(0.9, 0.0, abs(d.y)) * step(0.01, r) * smoothstep(0.2, 0.9, N.y);
  }
  vec3 amb = mix(uAmbGround, uAmbSky, N.y * 0.5 + 0.5) * ao;
  float fill = max(0.0, (dot(N, uFillDir) + 0.35) / 1.35);
  float key = dot(N, uKeyDir), sh = shadow();
  vec3 light = amb + uFill * fill * (0.45 + 0.55 * ao) + uKey * max(0.0, key) * sh;
  light += uKey * leaf * (0.22 + 0.5 * pow(max(0.0, dot(-V, uKeyDir)), 3.0)) * sh * ao;

  for (int i = 0; i < 2; i++) {
    vec3 d = uWinPos[i] - vP; float q = dot(d, d); vec3 l = d * inversesqrt(q + 1e-4);
    float front = smoothstep(-0.75, 0.5, dot(-d, uWinDir[i]));
    float cone = 0.25 + 0.75 * smoothstep(-0.1, 0.8, dot(-l, uWinDir[i]));
    light += uWarm * uWin[i] * front * cone * max(0.0, (dot(N, l) + 0.25) / 1.25) * (0.4 + 0.6 * ao) * 3.0 / (1.0 + q * 0.55);
  }

  vec3 d = uLanPos - vP; float q = dot(d, d), len = sqrt(q); vec3 l = d / (len + 1e-4);
  float flat2 = length(d.xz), out2 = smoothstep(0.42, 0.95, flat2);
  float ang = atan(-d.x, -d.z) - uLanYaw;
  vec3 pool = mix(uLanCol, texture2D(uPool, vec2(ang / 6.2831853, 0.5)).rgb, out2 * 0.85);
  float ribs = 1.0 - 0.34 * out2 * exp(-flat2 * 0.2) * smoothstep(0.35, 0.98, cos(ang * 8.0)) * (1.0 - leaf);
  float reach = 1.0 / (1.0 + q * 0.42 / uReach) * smoothstep(13.0 * uReach, 2.0, len);
  vec3 lamp = pool * uLan * ribs * reach * max(0.0, (dot(N, l) + 0.22 + leaf * 0.3) / (1.22 + leaf * 0.3)) * (0.35 + 0.65 * ao) * 3.4;
  /* Brass keeps its own colour: it takes a third of the lantern's light, mostly as warm white. The air, glass and paving carry the feelings. */
  vec3 onMetal = mix(vec3(1.0, 0.74, 0.44), uLanCol, 0.3);
  light += mix(lamp, onMetal * dot(lamp, vec3(0.333)) * 0.34, metal);

  vec3 col = albedo * light;
  float fres = pow(1.0 - max(0.0, dot(N, V)), 3.0);
  col += uRim * fres * (0.35 + 0.65 * smoothstep(-0.2, 0.8, N.y)) * (0.35 + 0.65 * sh) * ao * (1.0 - metal) * (1.0 - leaf * 0.6) * (0.35 + albedo);

  if (metal > 0.01) {
    vec3 R = reflect(-V, N);
    vec3 env = sky(normalize(vec3(R.x * 0.7, abs(R.y) * 0.8 + 0.02, -abs(R.z)))) * (0.6 + 0.4 * R.y);
    env += uFill * 2.2 * pow(max(0.0, dot(R, uFillDir)), 12.0) + uKey * 1.6 * pow(max(0.0, dot(R, uKeyDir)), 20.0);
    env += uWarm * (uWin.x * pow(max(0.0, dot(R, normalize(uWinPos[0] - vP))), 14.0) + uWin.y * pow(max(0.0, dot(R, normalize(uWinPos[1] - vP))), 14.0)) * 0.9;
    vec3 m = albedo * (env * 2.4 + light * 0.75) + albedo * onMetal * uLan * (0.05 + 0.5 * pow(1.0 - max(0.0, dot(N, V)), 2.0));
    col = mix(col, m, metal);
  }
  /* Cut-outs carry the lantern's light; anything lit only a little (the word) glows in its own colour. */
  col += vM.z > 0.5 ? vM.z * (uLanCol * uLan * 1.5 - col * min(1.0, uLan)) : albedo * vM.z * 1.7;

  vec3 vd = -V; float depth = distance(cameraPosition, vP) - uFocus;
  float fog = 1.0 - exp(-pow(max(0.0, depth - 4.0) / 42.0, 1.2));
  /* Air gathers low between the trees, behind the houses. */
  fog = max(fog, 0.34 * smoothstep(9.0, 34.0, length(vP.xz)) * smoothstep(3.4, -0.6, vP.y) * smoothstep(6.0, -8.0, vP.z));
  col = mix(col, sky(normalize(vec3(vd.x, max(vd.y, 0.0) * 0.55, vd.z))), fog);
  gl_FragColor = vec4(finish(col), 1.0);
}`;

export const depthVertex = /* glsl */ `void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;
export const depthFragment = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`;

export const skyVertex = /* glsl */ `
uniform mat4 uUnproject; varying vec3 vD;
void main() { vec4 p = uUnproject * vec4(position.xy, 1.0, 1.0); vD = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0.999999, 1.0); }`;
export const skyFragment = /* glsl */ `varying vec3 vD; uniform sampler2D uGrain; uniform float uTime; uniform vec3 uAmbSky; ${SKY}${FINISH}
void main() {
  vec3 d = normalize(vD), c = sky(d);
  /* Thin evening cloud in long bands, lit from below by what is left of the sun. */
  vec2 p = vec2(d.x / max(0.2, -d.z) * 0.34 + uTime * 0.0006, d.y * 1.15);
  float n = texture2D(uGrain, p).a * 0.6 + texture2D(uGrain, p * vec2(2.3, 3.1) + 0.37).a * 0.28 + texture2D(uGrain, p * vec2(5.1, 7.3) + 0.11).a * 0.12;
  float cloud = smoothstep(0.5, 0.74, n) * smoothstep(0.03, 0.12, d.y) * smoothstep(0.5, 0.2, d.y);
  c = mix(c, mix(uHorizon, uSkyLow, 0.55) * 0.9 + uAmbSky * 0.25, cloud * 0.5);
  gl_FragColor = vec4(finish(c), 1.0);
}`;

export const starVertex = /* glsl */ `
attribute vec3 aStar; uniform float uTime, uStars, uPx; varying float vA;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); p.z = p.w * 0.99999; gl_Position = p;
  float tw = 0.82 + 0.18 * sin(uTime * aStar.z + aStar.y * 40.0);
  vA = uStars * aStar.y * tw * smoothstep(0.02, 0.2, normalize(position).y);
  gl_PointSize = max(1.6, aStar.x * uPx);
}`;
/** Seeds and small lights carried on the evening air. They fill the space between the lens and the houses. */
export const moteVertex = /* glsl */ `
attribute vec3 aStar; uniform float uTime, uPx, uMotes; varying float vA;
void main() {
  vec3 p = position; float a = aStar.y * 6.2831853;
  p.x += sin(uTime * 0.11 * aStar.z + a) * 1.3; p.z += cos(uTime * 0.09 * aStar.z + a * 1.7) * 1.1; p.y += sin(uTime * 0.17 * aStar.z + a * 2.3) * 0.45;
  vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
  float d = -v.z; vA = uMotes * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 0.7 * aStar.z + a * 5.0), 2.0)) * smoothstep(1.0, 3.5, d);
  /* Nearer ones are larger and fainter, as a lens draws them. */
  float size = aStar.x * uPx * (26.0 / d + 90.0 / (d * d)); gl_PointSize = clamp(size, 1.5, 46.0 * uPx); vA *= min(1.0, 9.0 * uPx / gl_PointSize);
}`;
export const moteFragment = /* glsl */ `uniform vec3 uMoteCol; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uMoteCol * smoothstep(1.0, 0.55, r) * vA, 0.0); }`;

export const starFragment = /* glsl */ `varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, r) * vA; gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * a, a); }`;

export const paneVertex = /* glsl */ `attribute vec2 aInfo; uniform vec2 uAside; varying vec2 vU, vI; void main() { vU = uv; vI = aInfo; gl_Position = projectionMatrix * viewMatrix * vec4(position.x + mix(-uAside.x, uAside.y, aInfo.x), position.yz, 1.0); }`;
export const paneFragment = /* glsl */ `
varying vec2 vU, vI; uniform vec2 uWin; uniform vec3 uWarm;
${FINISH}
void main() {
  float on = mix(uWin.x, uWin.y, vI.x);
  vec2 p = vU - vec2(0.5, 0.42);
  float lamp = exp(-dot(p, p) * 5.5);
  vec3 c = mix(vec3(0.86, 0.34, 0.09), vec3(1.0, 0.76, 0.36), lamp) * (0.55 + 0.55 * lamp);
  if (vI.y < 0.5) {
    /* Drawn-back curtains and a small table lamp: someone is home. */
    float edge = abs(vU.x - 0.5) * 2.0, sweep = 0.62 + 0.26 * pow(abs(vU.y - 0.28), 1.3);
    float cur = smoothstep(sweep - 0.03, sweep + 0.03, edge);
    c = mix(c, vec3(0.98, 0.56, 0.24) * (0.52 + 0.14 * sin(edge * 46.0)), cur * 0.8);
    vec2 s = (vU - vec2(0.5, 0.3)) * vec2(0.84, 1.04);
    float w = mix(0.17, 0.085, clamp((s.y + 0.06) / 0.17, 0.0, 1.0));
    float shadeShape = smoothstep(0.012, -0.012, abs(s.x) - w) * smoothstep(-0.07, -0.058, s.y) * smoothstep(0.122, 0.11, s.y);
    c = mix(c, vec3(1.35, 1.12, 0.72), shadeShape);
    float stem = smoothstep(0.02, 0.008, abs(s.x)) * smoothstep(-0.05, -0.065, s.y);
    c = mix(c, vec3(0.4, 0.15, 0.06), stem * 0.7);
  }
  gl_FragColor = vec4(finish(c * on * (vI.y > 0.5 ? 1.5 : 2.2) + vec3(0.02, 0.018, 0.04)), 1.0);
}`;

/** The lights live in the glass itself. Each feeling is a small round body in its own colour, so they can be counted; where two touch, a soft bridge of mixed colour joins them. */
export const glassVertex = /* glsl */ `varying vec3 vP, vN, vL; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const glassFragment = /* glsl */ `
varying vec3 vP, vN, vL; uniform vec4 uOrb[${ORBS}]; uniform vec3 uOrbCol[${ORBS}]; uniform vec3 uCamLocal, uLanCol, uWarm; uniform float uLan, uFlash, uOrbR;
${SKY}${FINISH}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), rd = normalize(vL - uCamLocal);
  vec3 glow = vec3(0.0), body = vec3(0.0); float mass = 0.0, near = 1e-6;
  for (int i = 0; i < ${ORBS}; i++) {
    float w = uOrb[i].w; if (w < 0.002) continue;
    vec3 o = uOrb[i].xyz - uCamLocal; vec3 c = o - rd * dot(o, rd); float d = dot(c, c), k;
    if (i == ${ORBS - 1}) k = w * (1.15 * exp(-d * 62.0) + 0.15 * exp(-d * 10.0));
    else {
      float s = sqrt(d) - uOrbR * smoothstep(0.0, 0.85, w), e = exp(-max(s, -0.12) / 0.02);
      near += e; body += uOrbCol[i] * e;
      k = w * (0.42 * exp(-max(s, 0.0) * 22.0) + 0.05 * exp(-d * 10.0));
    }
    glow += uOrbCol[i] * k; mass += k;
  }
  /* Smooth minimum of the distances: below zero is inside a light. Each is a bright soft core that falls away to nothing at its edge. */
  float edge = -0.02 * log(near), deep = edge / uOrbR, solid = smoothstep(0.3, -0.5, deep); body /= near;
  vec3 hue = glow / max(mass, 1e-3), c = hue * (1.0 - exp(-mass * (2.1 + uFlash))) + uLanCol * uLan * (0.05 + 0.13 * smoothstep(0.95, 0.35, vL.y));
  body = mix(body, vec3(1.0, 0.98, 0.93), 0.62 * smoothstep(-0.35, -1.0, deep)) * (0.8 + 0.3 * smoothstep(0.1, -0.8, deep));
  float f = pow(1.0 - max(0.0, dot(N, V)), 2.4);
  vec3 R = reflect(-V, N);
  float streak = smoothstep(0.93, 0.985, dot(R, normalize(vec3(-0.45, 0.42, 0.78)))) + 0.6 * smoothstep(0.95, 0.99, dot(R, normalize(vec3(0.62, 0.25, 0.74))));
  c += sky(normalize(vec3(R.x, abs(R.y) + 0.05, -abs(R.z)))) * (0.1 + 0.55 * f) + vec3(0.8, 0.85, 1.0) * streak * 0.1;
  c = mix(c, body * (2.1 + 0.6 * uFlash), solid);
  float a = max(clamp(0.1 + 0.4 * f + mass * 0.7, 0.0, 0.95), solid);
  gl_FragColor = vec4(finish(c), a);
}`;

/** All soft halos in one instanced draw: windows, lantern, travelling lights. */
export const haloVertex = /* glsl */ `
attribute vec4 iPos, iCol; varying vec2 vU; varying vec4 vC;
void main() { vU = position.xy * 2.0; vC = iCol; vec4 v = viewMatrix * vec4(iPos.xyz, 1.0); v.xy += position.xy * iPos.w; gl_Position = projectionMatrix * v; if (iCol.a < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
export const haloFragment = /* glsl */ `
varying vec2 vU; varying vec4 vC;
void main() {
  float r = length(vU); if (r > 1.0) discard;
  float e = 1.0 - r, soft = e * e * e * 0.55 + exp(-r * r * 26.0) * 0.45;
  gl_FragColor = vec4(vC.rgb * vC.a * soft * 0.42, 0.0);
}`;
export const orbVertex = /* glsl */ `
attribute vec4 iPos, iCol; varying vec2 vU; varying vec4 vC;
void main() { vU = position.xy * 2.0; vC = iCol; vec4 v = viewMatrix * vec4(iPos.xyz, 1.0); v.xy += position.xy * iPos.w; gl_Position = projectionMatrix * v; if (iCol.a < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;

/** The eight feelings as small living lights. A flat square turned to the lens, shaded as a ball, so its edge is perfectly round at any size. */
export const marbleVertex = /* glsl */ `
attribute vec4 iPos, iCol, iFace, iMore; varying vec2 vU; varying vec4 vC, vF, vG;
void main() { vU = position.xy * 2.08; vC = iCol; vF = iFace; vG = iMore; vec4 v = viewMatrix * vec4(iPos.xyz, 1.0); v.xy += position.xy * 2.08 * iPos.w; gl_Position = projectionMatrix * v; if (iPos.w < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
export const marbleFragment = /* glsl */ `
varying vec2 vU; varying vec4 vC, vF, vG; uniform vec3 uSkyLow, uLanCol; uniform float uLan;
${FINISH}
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
void main() {
  float r = length(vU), px = fwidth(r); if (r > 1.0 + px) discard;
  float z = sqrt(max(0.0, 1.0 - r * r)); vec3 N = vec3(vU, z);
  vec3 c = vC.rgb;
  /* Lit from inside: full colour in the middle, deeper and richer towards the edge, and a cool line where the evening touches it. */
  vec3 col = mix(c * c * 0.6, c * 1.28 + 0.035, smoothstep(0.05, 0.95, z * 0.8 + N.y * 0.22));
  col += mix(uSkyLow, vec3(0.8, 0.85, 1.0), 0.5) * pow(1.0 - z, 3.0) * 0.75 * smoothstep(-0.6, 0.7, N.y);
  float spec = smoothstep(0.925, 0.99, dot(N, normalize(vec3(-0.42, 0.62, 0.66)))); col += vec3(1.0, 0.97, 0.92) * spec * 0.42;
  /* The face slides over the ball with the glance. */
  vec2 p = (vU - vG.xy * 0.2) / mix(0.9, 1.3, z); float s = abs(p.x), side = sign(p.x);
  float smile = vF.x, tilt = vF.y, open = vF.z * vG.z, gape = vF.w, e = max(px * 1.1, 0.012);
  vec2 q = vec2(s - 0.31, p.y - 0.06); float eye;
  if (vG.w > 0.5) eye = (abs(q.y + 2.6 * q.x * q.x - 0.04) - 0.032) + step(0.13, abs(q.x)) ;
  else eye = (length(q / vec2(0.088, max(0.02, 0.135 * open))) - 1.0) * min(0.088, max(0.02, 0.135 * open));
  float up = tilt * 0.085, lift = side > 0.0 && vG.w < -0.5 ? 0.1 : 0.0;
  float brow = seg(vec2(s, p.y), vec2(0.20, 0.30 + up + lift), vec2(0.42, 0.30 - up + lift)) - 0.026; if (abs(tilt) < 0.05 && vG.w > -0.5) brow = 1.0;
  float bend = -0.30 + smile * (2.4 * p.x * p.x - 0.06) + (vG.w < -0.5 ? p.x * 0.18 : 0.0), mouth = max(abs(p.y - bend) - 0.028, s - 0.2);
  if (gape > 0.0) mouth = max(max(p.y + 0.24 - 0.35 * p.x * p.x, -(p.y + 0.24 + gape * 0.24 * sqrt(max(0.0, 1.0 - p.x * p.x / 0.05)))), s - 0.22);
  float cheek = smoothstep(0.17, 0.02, length(vec2(s - 0.53, (p.y + 0.15) * 1.25)));
  col = mix(col, vec3(1.0, 0.34, 0.3) * 0.9, cheek * 0.34);
  float ink = smoothstep(e, -e, min(min(eye, brow), mouth)); col = mix(col, c * c * 0.05 + vec3(0.018, 0.01, 0.035), ink);
  float shine = smoothstep(0.034 + e, 0.034 - e, length(vec2(p.x - side * 0.31 + 0.028, p.y - 0.11))) * step(0.5, open) * step(vG.w, 0.5); col = mix(col, vec3(1.3), shine);
  gl_FragColor = vec4(finish(col * vC.a), smoothstep(1.0 + px, 1.0 - px, r));
}`;

export const mistVertex = /* glsl */ `
attribute vec4 iPos; attribute vec2 iSize; varying vec2 vU; varying float vK; varying vec3 vW;
void main() { vU = uv; vK = iPos.w; vec3 w = iPos.xyz + vec3(position.x * iSize.x, position.y * iSize.y, 0.0); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
export const mistFragment = /* glsl */ `
varying vec2 vU; varying float vK; varying vec3 vW; uniform sampler2D uGrain; uniform float uTime, uMist; uniform vec3 uHorizon, uSkyLow, uAmbSky;
${FINISH}
void main() {
  float n = texture2D(uGrain, vec2(vU.x * 0.42 + uTime * 0.0035 + vK, vU.y * 0.16 + vK)).a;
  float a = smoothstep(0.32, 0.78, n) * smoothstep(0.0, 0.4, vU.y) * smoothstep(1.0, 0.45, vU.y) * smoothstep(0.0, 0.22, vU.x) * smoothstep(1.0, 0.78, vU.x);
  gl_FragColor = vec4(finish(mix(uHorizon, uSkyLow, 0.45) * 0.75 + uAmbSky * 0.35), a * uMist);
}`;
