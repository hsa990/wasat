"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { motion, spots } from "@/components/scene/bus";
import { FeelingFace } from "@/components/ui";
import type { FeelingId } from "@/lib/domain/types";
import { FEELINGS } from "@/lib/feelings";
import css from "./ring.module.css";

const still = () => motion.isPaused() || matchMedia("(prefers-reduced-motion: reduce)").matches;
const watch = (run: () => void) => {
  const q = matchMedia("(prefers-reduced-motion: reduce)"), off = motion.subscribe(run);
  q.addEventListener("change", run); return () => { off(); q.removeEventListener("change", run); };
};

interface Props { picks: readonly FeelingId[]; onToggle: (id: FeelingId) => void; className?: string }

/**
 * The eight feelings around the lantern. These are ordinary buttons, laid out by the page. The 3D world puts a living light exactly
 * where each one is and carries it into the lantern when it is chosen. Without 3D, or with motion off, the drawn faces stay.
 */
export function FeelingRing({ picks, onToggle, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null), flat = useSyncExternalStore(watch, still, () => false);
  useEffect(() => {
    if (flat) return;
    const balls = new Map([...ref.current!.querySelectorAll<HTMLElement>("[data-ball]")].map((el) => [el.dataset.ball as FeelingId, el]));
    const read = (id: FeelingId) => { const b = balls.get(id)?.getBoundingClientRect(); return b && b.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 } : null; };
    spots.read = read; spots.show = 1;
    return () => { if (spots.read === read) { spots.read = null; spots.show = 0; spots.hot = null; } };
  }, [flat]);
  const hot = (id: FeelingId | null) => { spots.hot = id; };
  return (
    <div ref={ref} role="group" aria-label="المشاعر" className={`${css.ring} ${className}`} data-flat={flat ? "" : undefined}>
      {FEELINGS.map((f) => (
        <button key={f.id} type="button" className={css.one} style={{ "--tint": f.color } as React.CSSProperties} aria-pressed={picks.includes(f.id)} onClick={() => onToggle(f.id)}
          onPointerEnter={() => hot(f.id)} onPointerLeave={() => hot(null)} onFocus={() => hot(f.id)} onBlur={() => hot(null)}>
          <span data-ball={f.id} className={css.ball}><FeelingFace id={f.id} color={f.color} size={72} /></span>
          <span className={css.name}>{f.label}</span>
        </button>
      ))}
    </div>
  );
}
