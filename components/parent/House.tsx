"use client";
import { useRef, useState } from "react";
import { motion } from "@/components/scene/bus";
import { useGlide } from "@/components/ui/glide";
import type { ParentId } from "@/lib/domain/types";
import css from "./parent.module.css";

export const PARENT_NAME: Record<ParentId, string> = { mum: "ماما", dad: "بابا" };
const PAINT = { mum: { wall: "#4F8FE8", roof: "#2C62B8" }, dad: { wall: "#FF8270", roof: "#D9503F" } } as const;

/** Recipient marker: the only place outside the 3D world where a house colour appears. One drawing, two paints. */
export function House({ p, size = 28 }: { p: ParentId; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <path d="M5.5 13h21v13.5a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2z" fill={PAINT[p].wall} />
      <path d="M14.7 3.9a2 2 0 0 1 2.6 0L29.9 14.6c1 .9.4 2.4-.9 2.4H3c-1.3 0-1.9-1.5-.9-2.4z" fill={PAINT[p].roof} />
      <path d="M9 28.5v-5.3a2.7 2.7 0 0 1 5.4 0v5.3z" fill="#FFF6E6" />
      <rect x="17.6" y="20" width="5.6" height="5.2" rx="1.2" fill="#FFC857" />
    </svg>
  );
}

/** The parent's one panel. `at` names the screen and its state: when it changes, the paper glides to its new height. */
export function Sheet({ at, bar, foot, className = "", enter = css.step, children, ...rest }:
  { at: string; bar?: React.ReactNode; foot?: React.ReactNode; className?: string; enter?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const [still] = useState(motion.isPaused);
  useGlide(ref, at);
  return (
    <div ref={ref} className={`panel ${css.sheet} ${className}`} {...rest}>
      {bar}
      <div className={`panel-body ${bar ? css.body : ""} ${still ? "" : enter}`}>{children}</div>
      {foot}
    </div>
  );
}
