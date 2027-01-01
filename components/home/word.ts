/** The word وَسَط as one outline: the letters of Readex Pro (600) and the single stroke that carries them. Converted from the font once; 1000 units to the em, baseline at 0. */
type Piece = readonly [x: number, y: number, rest: string];
const LEFT: readonly Piece[] = [[739,-186,"q31 29 69 38q38 9 82 9l0 139q-58 0-112-24q-54-24-88-79l49-83z"],[113,0,"l0-139l538 0q2-53-10-93q-12-41-41-65q-29-24-82-24q-53 0-113 33q-60 33-115 102q-55 68-96 175l-40-123q47-109 108-181q60-72 130-108q69-36 143-36q89 0 147 38q57 37 85 102q28 64 28 147q0 82-25 172l-657 0z"],[113,0,"l0-740l142 0l0 740l-142 0z"]];
const RIGHT: readonly Piece[] = [[1722,0,"q-64 0-109-12q-46-13-78-30q-32-18-56-34l78-87q22 11 56 18q33 6 73 6l124 0q-8-52-29-99q-22-48-53-93l126-128q23 44 42 93q19 48 28 104q9 55 3 120q-6 65-33 142l-172 0z"],[1050,0,"l0-139l108 0q6-20 11-45q5-26 8-54q2-29 1-59l166-57q-13 64-26 111q-13 47-29 86q-16 38-37 75q-21 37-51 82l-151 0z"],[1372,0,"q-68 0-116-12q-49-13-80-29q-31-17-47-30l57-101q27 16 64 25q37 8 81 8l107 0q6-16 11-42q5-26 8-56q2-30 1-60l167-57q-13 64-26 111q-13 47-29 86q-17 38-38 75q-21 37-51 82l-109 0z"],[1671,-563,"l18 70l-253 66l-18-70l253-66z"],[2264,-437,"q45 0 85 22q39 22 69 65q29 42 46 103q17 61 17 139q0 44-10 91q-10 47-30 91q-21 44-55 79q-34 35-81 56q-48 21-111 21q-50 0-102-16q-53-17-100-58l47-93q30 9 65 17q35 7 75 7q33 0 67-9q34-9 62-34q28-25 43-70q-28 5-53 8q-25 3-45 3q-55 0-94-12q-40-12-64-34q-25-23-37-53q-12-30-12-66q0-51 16-97q16-46 46-82q29-36 69-57q39-21 87-21z"],[2177,-209,"q0 18 9 31q9 13 28 20q19 6 49 6q24 0 47-3q22-3 40-9q-3-30-15-60q-12-31-32-52q-21-22-50-22q-21 0-38 13q-18 13-28 33q-10 20-10 43z"],[2384,-667,"l18 70l-253 66l-18-70l253-66z"]];
/** Width with the two halves closed up, in units. */
export const WORD = 2544;
/** The outline with the halves `gap` em apart. One path, so there is no join to see at any width. */
export function wordPath(gap: number) {
  const half = gap * 500, at = (dx: number) => ([x, y, rest]: Piece) => `M${(x + dx).toFixed(1)} ${y}${rest}`, from = 113 - half, to = 1830 + half;
  return LEFT.map(at(-half)).join("") + RIGHT.map(at(half)).join("") + `M${from.toFixed(1)} 0V-139H${to.toFixed(1)}V0z`;
}
