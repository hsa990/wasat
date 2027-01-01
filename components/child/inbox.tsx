"use client";
import { useEffect, useRef, useState } from "react";
import { ActionButton, ErrorNote, StepHeading, useAction } from "@/components/ui";
import { ACTIVE_REQUEST } from "@/lib/domain/service";
import type { MeetingRequest, Message } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { formatDateTime } from "@/components/ui";
import { House } from "./art";
import { messageStatus, PARENT, requestStatus } from "./copy";
import { go, toSupport } from "./flow";
import { Body, Foot } from "./Panel";

const answered = (m: Message) => m.status === "replied" || m.status === "planned";
export function Inbox({ messages: all }: { messages: Message[] }) {
  /* Answers first. Otherwise the order stays as it was. */
  const messages = [...all.filter(answered), ...all.filter((m) => !answered(m))];
  return (
    <>
      <Body label="رسائلي">
        <StepHeading step="inbox" kind="task">رسائلي</StepHeading>
        {messages.length === 0 ? (
          <p>ما فيه رسائل للحين. أي رسالة ترسلها بتلقاها هنا، ومعها الرد إذا وصل.</p>
        ) : (
          <ul className="child-list">
            {messages.map((m) => (
              <li key={m.id}>
                <button type="button" className="child-choice clay-choice" onClick={() => go({ s: "thread", id: m.id })}>
                  <House of={m.to} size={36} />
                  <span className="min-w-0 flex-1">
                    {m.status === "held" ? `كتبتها ${PARENT[m.to].to}` : messageStatus(m)}
                    {m.status === "held" && <small>{messageStatus(m)}</small>}
                    {m.status === "planned" && <small>{formatDateTime(m.slot!)}</small>}
                    <small className="truncate" dir="auto">{m.text}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Body>
      <Foot><button type="button" className={`btn btn-child ${messages.length ? "btn-quiet" : "btn-primary"}`} onClick={toSupport}>أرجع للخيارات</button></Foot>
    </>
  );
}

export function RequestView({ request: r }: { request?: MeetingRequest }) {
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  const cancel = useAction((id: string) => api.child.cancelRequest(id));
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (wasAsking.current) opener.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  const words = r ? requestStatus(r) : { title: "ما عندك طلب لقاء", text: "تقدر تطلب لقاء المرشد من الخيارات." };
  const open = !!r && ACTIVE_REQUEST.includes(r.status);
  const confirm = async () => { const done = await cancel.run(r!.id); if (done?.ok) setAsking(false); };
  return (
    <>
      <Body label="طلب اللقاء">
        <StepHeading step={`request-${r?.status ?? "none"}`} kind="task">{words.title}</StepHeading>
        {r?.status === "scheduled" && r.slot && <p className="child-rule text-[1.375rem] font-semibold leading-[1.6]">{formatDateTime(r.slot)}</p>}
        <p>{words.text}</p>
        {open && r.note && (
          <div className="grid gap-1 border-t-2 border-rule pt-3.5">
            <h2 className="text-[1.125rem]">كلامك للمرشد</h2>
            <p className="whitespace-pre-wrap text-[1.125rem]" dir="auto">{r.note}</p>
          </div>
        )}
      </Body>
      {asking && open ? (
        <Foot>
          <p ref={question} tabIndex={-1} className="text-[1.1875rem] font-semibold">{r.status === "scheduled" ? "تلغي الطلب والموعد؟" : "تلغي طلب اللقاء؟"}</p>
          <ErrorNote code={cancel.error}>{cancel.error === "offline" ? "انقطع الاتصال، والطلب باقي مثل ما هو. جرّب مرة ثانية." : undefined}</ErrorNote>
          <div className="child-pair">
            <button type="button" className="btn btn-child btn-primary !px-3" onClick={() => { cancel.clear(); setAsking(false); }}>لا، أخليه</button>
            <ActionButton className="btn btn-child btn-quiet !px-3" pending={cancel.pending} pendingText="نلغيه الحين" onClick={confirm}>إيه، ألغيه</ActionButton>
          </div>
        </Foot>
      ) : (
        <Foot>
          <button type="button" className="btn btn-child btn-primary" onClick={toSupport}>أرجع للخيارات</button>
          {open && <button ref={opener} type="button" className="btn btn-child btn-text" onClick={() => setAsking(true)}>ألغي الطلب</button>}
        </Foot>
      )}
    </>
  );
}