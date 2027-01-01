/** Arabic normalisation so spelling variants match the same rule. A stretched letter («يضرررربني») counts once. */
export function normalise(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640\u200c-\u200f]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/(\p{L})\1{2,}/gu, "$1")
    .replace(/[^\p{L}\p{N}\s؟?]/gu, " ").replace(/\s+/g, " ").trim();
}

/** A counted «حرف» with the form Arabic needs for that number. */
export function letters(n: number): string {
  if (n === 1) return "حرف واحد";
  if (n === 2) return "حرفين";
  const tail = n % 100;
  return `${n} ${tail >= 3 && tail <= 10 ? "حروف" : "حرف"}`;
}
