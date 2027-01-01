"use client";
import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorNote, StepHeading, formatDateTime, useAction } from "@/components/ui";
import { openTime } from "@/lib/domain/service";
import type { Message } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { House } from "./art";
import { messageStatus, MOMENT, PARENT } from "./copy";
import { go, startWriting, toSupport } from "./flow";
import { Body, Foot } from "./Panel";
import { PAIR, points } from "./send";

/** Time together, step one: with whom. A parent who already has a request leads to that request. */
export function Time({ messages }: { messages: Message[] }) {
  const [now] = useState(() => Date.now());
  return (
    <>
      <Body label="طلب وقت">
        <StepHeading step="time" kind="task">ودّك تجلس مع مين؟</StepHeading>
        <p>تكتب وش ودّكم تسوون، وبعدها يوصلك الوقت.</p>
        <div className="child-pair">
          {PAIR.map((p) => {
            const open = openTime(messages, p, now);
            return (
              <button key={p} type="button" className="child-choice clay-choice child-parent" {...points(p)} onClick={() => (open ? go({ s: "thread", id: open.id }) : startWriting(p, "time"))}>
                <House of={p} size={52} /><span>{PARENT[p].name}{open && <small>{messageStatus(open)}</small>}</span>
              </button>
            );
          })}
        </div>
      </Body>
      <Foot><button type="button" className="btn btn-child btn-quiet" onClick={toSupport}>أرجع للخيارات</button></Foot>
    </>
  );
}

const CANCEL = { asked: "تلغي الطلب؟", planned: "تلغي الموعد؟" };
/** One request for time: just sent, seen, or with a time. The child can call it off at any point before it. */
export function TimeView({ message: m, justSent }: { message: Message; justSent: boolean }) {
  const [asking, setAsking] = useState(false), [now] = useState(() => Date.now());
  const question = useRef<HTMLParagraphElement>(null), opener = useRef<HTMLButtonElement>(null), was = useRef(false);
  const cancel = useAction((id: string) => api.child.cancelTime(id));
  useEffect(() => { if (asking) question.current?.focus(); else if (was.current) opener.current?.focus(); was.current = asking; }, [asking]);
  const who = PARENT[m.to], planned = m.status === "planned", open = !!openTime([m], m.to, now);
  const confirm = async () => { const done = await cancel.run(m.id); if (done?.ok) setAsking(false); };
  return (
    <>
      <Body label={planned ? "الموعد" : "طلبك"}>
        <StepHeading step={`time-${m.status}-${m.slot ?? ""}`} className={MOMENT}><span className="inline-flex items-center gap-2.5">{planned && <House of={m.to} size={34} />}{planned ? `موعدك مع ${who.name}` : m.status === "sent" ? `وصل طلبك ${who.to}.` : messageStatus(m)}</span></StepHeading>
        {planned && <p className="child-rule text-[1.375rem] font-semibold leading-[1.6]">{formatDateTime(m.slot!)}</p>}
        <p role="status">{planned ? (open ? "إذا تغيّر الوقت، بتشوفه هنا." : "هذا الموعد مرّ. تقدر تطلب وقت ثاني.") : m.status === "cancelled" ? "ولا يهمك. تقدر تطلب وقت ثاني متى ما تحب." : "إذا تحدد الوقت، بتلقاه في «رسائلي»."}</p>
        <div className={`grid gap-1 ${planned ? "child-split" : "child-rule"}`}>
          <h2 className="text-[1.125rem]">طلبك</h2>
          <p className="whitespace-pre-wrap" dir="auto">{m.text}</p>
        </div>
      </Body>
      {asking && open ? (
        <Foot>
          <p ref={question} tabIndex={-1} className="text-[1.1875rem] font-semibold">{planned ? CANCEL.planned : CANCEL.asked}</p>
          <ErrorNote code={cancel.error}>{cancel.error === "offline" ? "انقطع الاتصال، والطلب باقي مثل ما هو. جرّب مرة ثانية." : undefined}</ErrorNote>
          <div className="child-pair">
            <button type="button" className="btn btn-child btn-primary !px-3" onClick={() => { cancel.clear(); setAsking(false); }}>لا، أخليه</button>
            <ActionButton className="btn btn-child btn-quiet !px-3" pending={cancel.pending} pendingText="نلغيه الحين" onClick={confirm}>إيه، ألغيه</ActionButton>
          </div>
        </Foot>
      ) : (
        <Foot>
          {justSent && !planned
            ? <button type="button" className="btn btn-child btn-primary" onClick={() => go({ s: "bye" })}>يكفي اليوم</button>
            : <button type="button" className="btn btn-child btn-primary" onClick={toSupport}>أرجع للخيارات</button>}
          {open && <button ref={opener} type="button" className="btn btn-child btn-text" onClick={() => setAsking(true)}>{planned ? "ألغي الموعد" : "ألغي الطلب"}</button>}
        </Foot>
      )}
    </>
  );
}
