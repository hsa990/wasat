import { FEELINGS } from "@/lib/feelings";
import narrow from "./poster-narrow.webp";
import fine from "./poster-narrow-3x.webp";
import wide from "./poster-wide.webp";
import tall from "./poster-tall.webp";
import css from "./scene.module.css";

/** The same place as a still drawing: first paint, and the whole picture when WebGL is missing. */
function House({ of, wall, roof, edge, door }: { of: "mum" | "dad"; wall: string; roof: string; edge: string; door: string }) {
  return (
    <g>
      <ellipse cx="0" cy="4" rx="96" ry="12" fill="#1c1442" opacity=".28" />
      <rect x="-62" y="-196" width="24" height="58" rx="4" fill="#efdfc4" /><rect x="-67" y="-202" width="34" height="11" rx="4" fill={door} />
      <path d="M-70 0V-98L0-172L70-98V0Q70 4 66 4H-66Q-70 4-70 0Z" fill={wall} />
      <path d="M-70-6H70V4H-70Z" fill="#dcc8ab" />
      <path d="M-90-88L0-184L90-88" fill="none" stroke={roof} strokeWidth="22" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M-86-80L0-171L86-80" fill="none" stroke={edge} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="0" cy="-116" r="14" fill="#fbeed6" /><circle cx="0" cy="-116" r="10" fill="#f2a04c" />
      <path d="M-52 2V-46a19 19 0 0 1 38 0V2Z" fill="#fbeed6" /><path d="M-47 2V-45a14 14 0 0 1 28 0V2Z" fill={door} /><circle cx="-24" cy="-28" r="2.500" fill="#ffd98a" />
      <path d="M6-26V-62a24 24 0 0 1 48 0V-26Z" fill="#fbeed6" /><path d="M11-29V-61a19 19 0 0 1 38 0V-29Z" fill="#ffbe5c" />
      <path d="M30-80V-29M11-54H49" stroke="#fbeed6" strokeWidth="3" /><rect x="2" y="-29" width="56" height="7" rx="3" fill="#fbeed6" />
      <ellipse className={css.glow} data-of={of} cx="30" cy="-52" rx="62" ry="58" fill="url(#w-glow)" />
    </g>
  );
}
/** `poster`: the home page opens on a picture of the real scene (tests/poster/build.mjs), so nothing is seen to change when the 3D takes over. */
export default function Picture({ poster }: { poster: boolean }) {
  /* Whole-number generator: the same sky on the server and in every browser. */
  let seed = 20261; const next = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const star = (n: number, top: number, span: number) => Array.from({ length: n }, (_, i) => <circle key={i} cx={next(3200) - 1600} cy={top + next(span)} r={i % 9 === 0 ? 2.2 : 1.2} />);
  const stars = star(120, -1100, 960), below = star(110, -140, 1100);
  return (<>
    {poster && (
      <picture className={css.poster}>
        <source media="(min-width: 900px) and (max-aspect-ratio: 9/7), (min-aspect-ratio: 1/1) and (max-aspect-ratio: 9/7)" srcSet={tall.src} width={tall.width} height={tall.height} />
        <source media="(min-width: 900px), (min-aspect-ratio: 1/1)" srcSet={wide.src} width={wide.width} height={wide.height} />
        <img src={narrow.src} srcSet={`${narrow.src} 2x, ${fine.src} 3x`} width={narrow.width} height={narrow.height} alt="" fetchPriority="high" decoding="sync" />
      </picture>
    )}
    <svg className={css.picture} viewBox="-430 -330 860 440" preserveAspectRatio="xMidYMid meet" focusable="false">
      <defs>
        <radialGradient id="w-glow"><stop offset="0" stopColor="#ffb14d" stopOpacity=".55" /><stop offset="1" stopColor="#ffb14d" stopOpacity="0" /></radialGradient>
        <linearGradient id="w-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d5aa8" stopOpacity=".7" /><stop offset="1" stopColor="#ffbf62" stopOpacity=".9" /></linearGradient>
        <linearGradient id="w-ground" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="620"><stop offset="0" stopColor="#1c1442" stopOpacity="0" /><stop offset="1" stopColor="#1c1442" stopOpacity=".42" /></linearGradient>
      </defs>
      <g fill="#fff1dc" style={{ opacity: "var(--star)" }}>{stars}<g className={css.below}>{below}</g></g>
      <g className={css.place}>
        <path d="M-3000-70C-900-150-640-60-380-104S60-60 300-108S900-150 3000-70V400H-3000Z" fill="var(--hill-a)" />
        <path d="M-3000-40C-900-92-560-40-300-66S220-34 420-70S900-88 3000-40V400H-3000Z" fill="var(--hill-b)" />
        <path d="M-3000-10C-800-40-420-22 0-24S800-40 3000-10V3000H-3000Z" fill="var(--grass)" />
        <path d="M-3000 60C-600 24-300 40 0 36S600 24 3000 60V3000H-3000Z" fill="var(--grass-2)" /><path d="M-3000 60C-600 24-300 40 0 36S600 24 3000 60V3000H-3000Z" fill="url(#w-ground)" />
        <g fill="var(--leaf)"><circle cx="0" cy="-196" r="72" /><circle cx="-76" cy="-166" r="56" /><circle cx="78" cy="-168" r="55" /><circle cx="-34" cy="-236" r="46" /><circle cx="42" cy="-234" r="48" /><circle cx="-128" cy="-138" r="36" /><circle cx="130" cy="-140" r="36" /></g>
        <path d="M-17-8C-8-60-12-100-14-150H12C10-100 8-60 19-8Z" fill="#6d5354" />
        <path d="M-46-18Q0-10 46-18" fill="none" stroke="#c08a5a" strokeWidth="7" strokeLinecap="round" /><path d="M-38-16V0M38-16V0" stroke="#6d4b40" strokeWidth="6" strokeLinecap="round" />
        <path d="M-238 26C-190 62-150 54-96 46M238 26C190 62 150 54 96 46" fill="none" stroke="#cdb394" strokeWidth="24" strokeLinecap="round" /><path d="M-24 66C-34 120 6 170-34 260S-96 480-70 3000H190C130 480 40 380 62 270S28 130 24 66Z" fill="#cdb394" />
        <g transform="translate(-262 16)"><House of="mum" wall="#7fabee" roof="#3f7ad6" edge="#f3e2c6" door="#2c549f" /></g>
        <g transform="translate(262 16) scale(-1 1)"><House of="dad" wall="#fca593" roof="#ea6a59" edge="#f3e2c6" door="#a83e34" /></g>
        <ellipse cx="0" cy="48" rx="118" ry="24" fill="#a98f7d" /><ellipse cx="0" cy="45" rx="116" ry="22" fill="#dcc6a6" /><ellipse cx="0" cy="44" rx="70" ry="13" fill="none" stroke="#b79c80" strokeWidth="3" />
        <path d="M-32 26H32L36 44Q0 56-36 44Z" fill="#cdb59b" /><ellipse cx="0" cy="26" rx="32" ry="7" fill="#e6d5ba" />
        <g className={css.lantern}>
          <circle cx="0" cy="-14" r="90" fill="url(#w-glow)" />
          <path d="M-17 14Q-24-10-15-32H15Q24-10 17 14Z" fill="url(#w-glass)" />
          {FEELINGS.map((f, i) => <circle key={f.id} data-orb={f.id} cx={((i % 3) - 1) * 9} cy={-24 + Math.floor(i / 3) * 13} r="5.500" fill={f.color} style={{ display: "none" }} />)}
          <path d="M-17 14Q-24-10-15-32M17 14Q24-10 15-32M-6 14Q-9-10-5-32M6 14Q9-10 5-32" fill="none" stroke="#a9763d" strokeWidth="2.500" />
          <path d="M-23 24L-20 14H20L23 24Z" fill="#b5813f" /><path d="M-20-32H20L16-40Q12-54 0-60Q-12-54-16-40Z" fill="#c9954d" /><circle cx="0" cy="-68" r="7" fill="none" stroke="#c9954d" strokeWidth="3" />
        </g>
      </g>
    </svg>
  </>);
}
