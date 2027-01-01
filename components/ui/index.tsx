"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ErrorCode, FeelingId, Result } from "@/lib/domain/types";

/** Runs one async action at a time. Extra presses while pending are ignored. */
export function useAction<A extends unknown[], T>(fn: (...args: A) => Promise<Result<T>>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const busy = useRef(false), alive = useRef(true), latest = useRef(fn);
  useEffect(() => { latest.current = fn; });
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = useCallback(async (...args: A): Promise<Result<T> | null> => {
    if (busy.current) return null;
    busy.current = true; setPending(true); setError(null);
    try {
      const r = await latest.current(...args);
      if (alive.current && !r.ok) setError(r.error);
      return r;
    } catch {
      if (alive.current) setError("offline");
      return { ok: false, error: "offline" };
    } finally { busy.current = false; if (alive.current) setPending(false); }
  }, []);
  const clear = useCallback(() => setError(null), []);
  return { run, pending, error, clear };
}

export const ERROR_TEXT: Record<ErrorCode, string> = {
  offline: "انقطع الاتصال، وكلامك محفوظ. نقدر نحاول مرة ثانية.",
  forbidden: "حسابك ما يقدر يسوي هالشي.",
  not_found: "ما لقيناه. يمكن القائمة تغيّرت.",
  invalid_state: "الحالة تغيّرت قبل ما نخلّص، واللي قدامك الحين هو الجديد.",
  invalid_input: "النص فاضي أو أطول من المسموح.",
  active_request: "عندك طلب لقاء من قبل. تقدر تتابعه أو تلغيه.",
  ai_unavailable: "الاقتراحات ما تشتغل الحين، وتقدر ترسل ردّك مثل ما هو.",
};

export function ErrorNote({ code, id, children }: { code?: ErrorCode | null; id?: string; children?: React.ReactNode }) {
  const text = children ?? (code ? ERROR_TEXT[code] : null);
  return (
    <div role="alert" id={id}>
      {text ? (
        <p className="note-error">
          <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="mt-1 shrink-0"><circle cx="12" cy="12" r="9.5" /><path d="M12 7v6M12 16.8v.1" /></svg>
          <span>{text}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Keeps its width and stays focusable while pending. */
export function ActionButton({ pending, pendingText, children, className = "btn btn-primary", onClick, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; pendingText: string }) {
  return (
    <button type="button" {...rest} className={className} aria-disabled={pending || rest["aria-disabled"] || undefined} onClick={(e) => { if (!pending) onClick?.(e); }}>
      <span className="grid">
        <span className="col-start-1 row-start-1" style={{ visibility: pending ? "hidden" : "visible" }}>{children}</span>
        <span className="col-start-1 row-start-1" style={{ visibility: pending ? "visible" : "hidden" }}>{pendingText}</span>
      </span>
    </button>
  );
}

const HEADING = {
  moment: "text-[clamp(2rem,1.5rem+2vw,2.75rem)] leading-[1.3]",
  task: "text-[1.875rem] leading-[1.35] wide:text-[2.125rem]",
  label: "text-[1.375rem]",
};
/** Heading that takes focus when `step` changes, so keyboard and screen-reader users land in the right place. */
export function StepHeading({ step, children, kind, className = kind ? HEADING[kind] : "text-[1.75rem] wide:text-[2rem]" }:
  { step: string; children: React.ReactNode; kind?: keyof typeof HEADING; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [step]);
  return <h1 ref={ref} tabIndex={-1} className={className}>{children}</h1>;
}

/** Polite announcements. Render once per interface. */
export function Announcer({ message }: { message: string }) {
  return <p role="status" className="sr-only">{message}</p>;
}

const FACE: Record<FeelingId, React.ReactNode> = {
  happy: <><path d="M15 20v1M33 20v1" /><path d="M14 29c4 7 16 7 20 0" /></>,
  missing: <><path d="M13 21c1.500-2 4.500-2 6 0M29 21c1.500-2 4.500-2 6 0" /><path d="M19 32c3 1.500 7 1.500 10 0" /></>,
  worried: <><path d="M12 17l6-3M36 17l-6-3M16 21.500v1M32 21.500v1" /><path d="M16 33c2-3 4 1 6-1s4 2 6 0 3-1 4 0" /></>,
  sad: <><path d="M15 21v1M33 21v1" /><path d="M16 34c3-5 13-5 16 0" /></>,
  angry: <><path d="M12 15l7 4M36 15l-7 4M16 22.500v.5M32 22.500v.5" /><path d="M17 33h14" /></>,
  confused: <><path d="M13 15c1.500-2 4.500-2.500 6.500-1M29 17.500c2-.5 4.500 0 6 1.500" /><path d="M18.500 20.500v1M34 21.500v1" /><path d="M18 33.500c1.500-1.800 3.200-1.800 4.700 0s3.200 1.800 4.700 0 2.600-1.600 3.600-1" /></>,
  loved: <><path d="M12.500 22c1.500-2.600 5-2.600 6.500 0M29 22c1.500-2.600 5-2.600 6.500 0" /><path d="M19 29c2.500 3 7.500 3 10 0" /><g fill="#e2476f" fillOpacity=".5" stroke="none"><ellipse cx="12.500" cy="28" rx="4" ry="2.700" /><ellipse cx="35.500" cy="28" rx="4" ry="2.700" /></g></>,
  tired: <><path d="M12 21h7M29 21h7" /><path d="M21 32c2-1.500 4-1.500 6 0" /></>,
};
const mix = (a: string, b: string, part: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - part) + parseInt(b.slice(i, i + 2), 16) * part).toString(16).padStart(2, "0")).join("")}`;
/** A small clay light with a face for each feeling. The word beside it carries the meaning for screen readers. */
export function FeelingFace({ id, color, size = 48 }: { id: FeelingId; color: string; size?: number }) {
  const ball = `ball${useId().replace(/\W/g, "")}`;
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="#241b47" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <radialGradient id={ball} cx="42%" cy="30%" r="76%">
        <stop offset="0" stopColor={mix(color, "#fff3dc", 0.34)} /><stop offset="0.55" stopColor={color} /><stop offset="1" stopColor={mix(color, "#6b3a4e", 0.3)} />
      </radialGradient>
      <circle cx="24" cy="24" r="22" fill={`url(#${ball})`} stroke="none" />
      {FACE[id]}
    </svg>
  );
}

/** Focus-safe, client-only dates: Gregorian calendar, Latin digits. */
export const formatDateTime = (t: number) =>
  new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(t);
export const formatTime = (t: number) =>
  new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { hour: "numeric", minute: "2-digit" }).format(t);
