import type { ParentId } from "@/lib/domain/types";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const INK = "#241b47";

/** The recipient marker: the same house for both, in the house's own colours. The parents' app draws the same paths. */
export function House({ of, size = 30 }: { of: ParentId; size?: number }) {
  const mum = of === "mum";
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <path d="M5.5 13h21v13.5a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2z" fill={mum ? "#4F8FE8" : "#FF8270"} />
      <path d="M14.7 3.9a2 2 0 0 1 2.6 0L29.9 14.6c1 .9.4 2.4-.9 2.4H3c-1.3 0-1.9-1.5-.9-2.4z" fill={mum ? "#2C62B8" : "#D9503F"} />
      <path d="M9 28.5v-5.3a2.7 2.7 0 0 1 5.4 0v5.3z" fill="#FFF6E6" />
      <rect x="17.6" y="20" width="5.6" height="5.2" rx="1.2" fill="#FFC857" />
    </svg>
  );
}
/** The counsellor's tree and the resting moon, cut from the same flat clay as the houses. */
export function Tree({ size = 30 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <path d="M14 18h4l.8 11h-5.6z" fill="#8A5A3C" />
      <path d="M16 2.5c4.8 0 7.8 2.9 8 6.2 3.2.8 5 3.2 5 6 0 3.7-3 6.3-6.6 6.3H9.6C6 21 3 18.4 3 14.7c0-2.8 1.8-5.2 5-6 .2-3.3 3.2-6.2 8-6.2z" fill="#5FA982" />
      <path d="M29 14.7c0 3.7-3 6.3-6.6 6.3H9.6C6 21 3 18.4 3 14.7c3.5 2.6 8.5 3.3 13 3.3s9.5-.7 13-3.3z" fill="#3F8464" />
    </svg>
  );
}
/** Time together: a plain clay clock. It takes neither house's colour. */
export const Clock = ({ size = 30 }: { size?: number }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0"><circle cx="16" cy="16" r="13.5" fill="#C98A1B" /><circle cx="16" cy="16" r="10" fill="#FFF6E6" /><path d="M16 9.800V16l4.200 2.700" fill="none" stroke="#241b47" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Rest = ({ size = 30 }: { size?: number }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0"><circle cx="16" cy="16" r="13.5" fill="#2A2050" /><path d="M18.5 7.5A8.7 8.7 0 1 0 24.3 18.8 7.4 7.4 0 0 1 18.5 7.5z" fill="#FFE3A3" /></svg>
);
export const Lock = () => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" className="mt-1 shrink-0" {...line}><rect x="5" y="10.500" width="14" height="10" rx="2.500" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></svg>;
export const Helper = () => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" className="mt-1 shrink-0" {...line}><circle cx="12" cy="7.500" r="3.500" /><path d="M5 20.500c.5-4.500 3.300-7 7-7s6.500 2.500 7 7" /></svg>;
export const Phone = () => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" className="shrink-0" {...line}><path d="M6 3.500h3l1.500 4.500-2 1.500a11 11 0 0 0 6 6l1.500-2 4.500 1.500v3a2.500 2.500 0 0 1-2.700 2.500C10.500 20 4 13.500 3.500 6.200A2.500 2.500 0 0 1 6 3.500z" /></svg>;
export const EyeOff = () => <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" {...line}><path d="M4 4l16 16M9.500 5.600A10 10 0 0 1 12 5.300c5 0 8.500 4 9.500 6.700a11 11 0 0 1-2.600 3.700M6.200 7.700A11.500 11.500 0 0 0 2.500 12c1 2.700 4.500 6.700 9.500 6.700 1.600 0 3-.4 4.200-1" /></svg>;
export const Chevron = () => <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" {...line} strokeWidth={2.600}><path d="M9 5l7 7-7 7" /></svg>;
export const Tick = () => <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" {...line} strokeWidth={2.400}><path d="M2.500 7.500l3 3 6-7" /></svg>;

/** Picture code: six different outlines, so none depends on colour. */
export const PICTURES: { id: string; name: string; art: React.ReactNode }[] = [
  { id: "moon", name: "قمر", art: <path d="M30 7A17.500 17.500 0 1 0 41 31 14.500 14.500 0 0 1 30 7z" fill="#FFDf8c" /> },
  { id: "fish", name: "سمكة", art: <><path d="M6 24c5-9 19-12 28-2l8-7v18l-8-7c-9 10-23 7-28-2z" fill="#8FD3E8" /><path d="M15 21.500v.1" strokeWidth="4" /></> },
  { id: "tree", name: "شجرة", art: <><path d="M24 30v12" /><path d="M24 5 37 20h-6l8 11H9l8-11h-6z" fill="#8FC7A8" /></> },
  { id: "boat", name: "قارب", art: <><path d="M5 31h38l-6 10H11z" fill="#E8A87C" /><path d="M23 5v21H9z" fill="#fff" /><path d="M28 12v14h11z" fill="#fff" /></> },
  { id: "cup", name: "كوب", art: <><path d="M33 18h4a6 6 0 0 1 0 12h-4" /><path d="M9 14h24v18a8 8 0 0 1-8 8h-8a8 8 0 0 1-8-8z" fill="#F4B6C8" /></> },
  { id: "kite", name: "طائرة ورقية", art: <><path d="M27 4 40 17 22 34 14 12z" fill="#C9B3F5" /><path d="M27 4 22 34M14 12l26 5M22 34c-6 1-3 6-8 6s-3-3-7 2" fill="none" /></> },
];
export function Picture({ id, size = 44 }: { id: string; size?: number }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{PICTURES.find((p) => p.id === id)?.art}</svg>;
}