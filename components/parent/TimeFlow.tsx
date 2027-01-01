"use client";
import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorNote, StepHeading, formatDateTime, formatTime, useAction } from "@/components/ui";
import { togetherSlots } from "@/lib/domain/service";
import type { Message, ParentId } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { Sheet } from "./House";
import css from "./parent.module.css";

const dayOf = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const dayName = (t: number) => new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(t);

/** The child asked for time together. The parent answers with a time. There is no button to refuse, and nothing here mentions the other parent. */
export function TimeFlow({ p, m, bar, onBack, say }: { p: ParentId; m: Message; bar: React.ReactNode; onBack: () => void; say: (t: string) => void }) {
  const [changing, setChanging] = useState(false), [slot, setSlot] = useState<number | null>(null), [missing, setMissing] = useState(false);
  const [now] = useState(() => Date.now()), [fresh, setFresh] = useState(false);
  const group = useRef<HTMLFieldSetElement>(null);
  const plan = useAction((t: number) => api.parent(p).planTime(m.id, t));
  const slots = togetherSlots(now), days = [...new Set(slots.map(dayOf))];
  const planned = m.status === "planned" && m.slot !== undefined, picking = !planned || changing;
  useEffect(() => { if (fresh && planned) say("وصل الموعد لليان."); }, [fresh, planned, say]);

  const submit = async () => {
    if (slot === null) { plan.clear(); setMissing(true); group.current?.querySelector("input")?.focus(); return; }
    const r = await plan.run(slot);
    if (r?.ok) { setFresh(true); setChanging(false); setSlot(null); }
  };
  const change = (on: boolean) => { plan.clear(); setMissing(false); setSlot(null); setChanging(on); };

  if (m.status === "cancelled") return (
    <Sheet at="time-cancelled" bar={bar} foot={<div className={`panel-foot ${css.foot}`}><button type="button" className="btn btn-primary" onClick={onBack}>أرجع لرسائلي</button></div>}>
      <StepHeading step="time-cancelled" kind="task">ليان ألغت الطلب</StepHeading>
      <p className="mt-3 mb-4">عادي، وما يحتاج تسألها ليش. تقدر تطلب وقت ثاني متى ما حبّت.</p>
    </Sheet>
  );
  if (!picking) return (
    <Sheet at="time-set" bar={bar} foot={
      <div className={`panel-foot ${css.foot}`}>
        <button type="button" className="btn btn-primary" onClick={onBack}>أرجع لرسائلي</button>
        <button type="button" className="btn btn-quiet" onClick={() => change(true)}>أغيّر الموعد</button>
      </div>
    }>
      <StepHeading step={`time-set-${m.slot}`} kind={fresh ? "moment" : "task"}>{fresh ? "وصل الموعد لليان" : "موعدك مع ليان"}</StepHeading>
      <p className={`${css.letter} mt-3`}>{formatDateTime(m.slot!)}</p>
      <h2 className="mt-6 text-[1.0625rem]">طلب ليان</h2>
      <p className={`${css.said} mt-1 mb-4`}>{m.text}</p>
    </Sheet>
  );
  return (
    <Sheet at={`time-pick:${changing}`} bar={bar} className={css.tall} foot={
      <div className={`panel-foot ${css.foot}`}>
        <ErrorNote>{missing ? "اختر وقت أول." : plan.error === "invalid_input" ? "هذا الوقت مو متاح. اختر وقت ثاني." : undefined}</ErrorNote>
        {plan.error && plan.error !== "invalid_input" ? <ErrorNote code={plan.error} /> : null}
        <ActionButton className="btn btn-primary" pending={plan.pending} pendingText="نرسل الموعد…" onClick={submit}>{changing ? "أثبّت الموعد الجديد" : "أثبّت الموعد"}</ActionButton>
        {changing && <button type="button" className="btn btn-quiet" onClick={() => change(false)}>أخليه مثل ما هو</button>}
      </div>
    }>
      <StepHeading step={`time-pick-${changing}`} kind="task">{changing ? "اختر موعد ثاني" : "ليان ودّها تجلس معك"}</StepHeading>
      <p className={`${css.letter} ${css.band}`}>{m.text}</p>
      <fieldset ref={group} className={css.times}>
        <legend>متى تكون ليان عندك؟</legend>
        {days.map((d) => (
          <div key={d} className={css.day}>
            <span aria-hidden>{dayName(d)}</span>
            {slots.filter((t) => dayOf(t) === d).map((t) => (
              <label key={t} className={css.time}>
                <input type="radio" name="time" aria-label={formatDateTime(t)} checked={slot === t} onChange={() => { setSlot(t); setMissing(false); plan.clear(); }} />
                <span aria-hidden>{formatTime(t)}</span>
              </label>
            ))}
          </div>
        ))}
      </fieldset>
    </Sheet>
  );
}
