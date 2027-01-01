import type { FeelingId } from "@/lib/domain/types";
/** Colour is never the only signal: every feeling also has a word, and a face drawn by <FeelingFace>. */
export const FEELINGS: { id: FeelingId; label: string; color: string }[] = [
  { id: "happy", label: "فرح", color: "#FFC857" },
  { id: "missing", label: "شوق", color: "#C79BFF" },
  { id: "worried", label: "قلق", color: "#7FD6C2" },
  { id: "sad", label: "حزن", color: "#7FB2FF" },
  { id: "angry", label: "غضب", color: "#FF7A66" },
  { id: "confused", label: "حيرة", color: "#B4DB6E" },
  { id: "loved", label: "حب", color: "#FF8FC4" },
  { id: "tired", label: "تعب", color: "#B9C3E6" },
];
