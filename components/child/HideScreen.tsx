"use client";
import { useEffect, useRef, useState } from "react";
import { StepHeading } from "@/components/ui";
import { PictureGrid } from "./start";
import { startOver, unhide } from "./flow";

/** Fixed positions, so the sky never moves or flashes. */
const noise = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return +(v - Math.floor(v)).toFixed(4); };
const STARS = Array.from({ length: 64 }, (_, n) => ({
  x: noise(n) * 100, y: noise(n + 200) * 100, r: 0.6 + noise(n + 400) * 1.1, o: 0.4 + noise(n + 600) * 0.5,
}));

export default function HideScreen({ code }: { code: string | null }) {
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [again, setAgain] = useState(0);
  const [restarting, setRestarting] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasRestarting = useRef(false);
  const locked = useRef(false);
  useEffect(() => {
    if (restarting) question.current?.focus();
    else if (wasRestarting.current) opener.current?.focus();
    wasRestarting.current = restarting;
  }, [restarting]);

  const pick = (id: string) => {
    if (locked.current) return;
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    if (next.length < 3) { setPicked(next); return; }
    if (next.join("-") === code) { locked.current = true; setPicked(next); unhide(); return; }
    setPicked([]); setAgain((n) => n + 1);
  };
  return (
    <main className="child-hide">
      <svg aria-hidden className="child-hide-sky">
        {STARS.map((s, n) => <circle key={n} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#FFF6E6" opacity={s.o} />)}
      </svg>
      <div className="child-hide-words relative m-auto grid w-full max-w-[400px] gap-5 px-5 py-10 text-center text-[1.25rem]">
        {choosing ? (
          <>
            <StepHeading step="pictures">اختر 3 صور</StepHeading>
            <p role="status" className="min-h-[2.1rem]">{again > 0 && picked.length === 0 ? `جرّب مرة ثانية${again % 2 ? "" : "\u00a0"}` : ""}</p>
            <PictureGrid picked={picked} onPick={pick} />
            {restarting ? (
              <div className="grid gap-3">
                <p ref={question} tabIndex={-1} className="font-semibold">نبدأ من الأول؟</p>
                <div className="child-pair">
                  <button type="button" className="btn btn-child btn-quiet on-night" onClick={() => setRestarting(false)}>لا</button>
                  <button type="button" className="btn btn-child btn-quiet on-night" onClick={startOver}>إيه، من الأول</button>
                </div>
              </div>
            ) : (
              <button ref={opener} type="button" className="btn btn-child btn-text justify-self-center" onClick={() => setRestarting(true)}>أبدأ من جديد</button>
            )}
          </>
        ) : (
          <>
            <StepHeading step="sky">سماء الليل</StepHeading>
            <p>النجوم كثيرة الليلة.</p>
            <button type="button" className="btn btn-child btn-quiet on-night justify-self-center" onClick={() => (code ? setChoosing(true) : unhide())}>أكمل</button>
          </>
        )}
      </div>
    </main>
  );
}