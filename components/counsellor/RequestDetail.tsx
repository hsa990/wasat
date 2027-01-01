"use client";
import { useEffect, useRef, useState } from "react";
import { nextSlots, type RequestAction } from "@/lib/domain/service";
import type { MeetingRequest } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { ActionButton, ErrorNote, formatDateTime, useAction } from "@/components/ui";
import { ChildWords, ConfirmDialog, DoneLine, Fact, NoteField, Panel, RequestPath, When } from "./parts";
import { dayKey, isDone } from "./text";
import { WeekGrid } from "./WeekBoard";

/** Fills the bar on a phone, keeps its own width inside the panel. */
const MAIN = "btn btn-primary justify-self-start max-wide:w-full";
type Ask = "cancelAppointment" | "met" | "close";

export default function RequestDetail({ request: r, requests, now, headingRef, draft, setDraft, announce }: {
  request: MeetingRequest; requests: MeetingRequest[]; now: number; headingRef: React.Ref<HTMLHeadingElement>;
  draft: string; setDraft: (v: string) => void; announce: (m: string) => void;
}) {
  const { run, pending, error, clear } = useAction((act: RequestAction) => api.counsellor.updateRequest(r.id, act));
  const [ask, setAsk] = useState<Ask | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const next = useRef<HTMLHeadingElement>(null), note = useRef<HTMLTextAreaElement>(null), slots = useRef<HTMLFieldSetElement>(null);

  const seen = useRef(r.status);
  useEffect(() => {
    if (ask || seen.current === r.status) return;
    seen.current = r.status;
    next.current?.focus();
  }, [r.status, ask]);

  const act = async (action: RequestAction, said: string, shown = said) => {
    setDone(null);
    const result = await run(action);
    if (!result?.ok) return;
    setAsk(null); setSlot(null); setMissing(false); setDone(shown); announce(said);
  };
  const askFor = (a: Ask) => { clear(); setAsk(a); };
  const schedule = () => {
    if (slot === null) { clear(); setMissing(true); slots.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus(); return; }
    void act({ type: "schedule", slot }, `تثبّت الموعد: ${formatDateTime(slot)}`, "تثبّت الموعد.");
  };
  const tryClose = () => {
    clear();
    if (!draft.trim()) { setMissing(true); note.current?.focus(); return; }
    setAsk("close");
  };
  const early = r.slot !== undefined && r.slot > now;

  return (
    <article className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_280px]">
      <header className="grid gap-5 @3xl:col-span-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-[1.75rem] wide:text-[2rem]">طلب لقاء من {r.childName}</h2>
        {r.status === "cancelled" ? null : <div className="@container max-w-[660px]"><RequestPath status={r.status} /></div>}
      </header>

      <div className="grid min-w-0 content-start gap-6">
        <Panel id="child-note" title="ملاحظة الطفل">
          {r.note ? <ChildWords>{r.note}</ChildWords> : <p className="text-ink-2">الطفل ما كتب ملاحظة مع الطلب.</p>}
        </Panel>

        <Panel id="next-step" tone={isDone(r) ? "plain" : "act"}>
          <DoneLine>{done}</DoneLine>
          <div className="grid gap-4">
          {r.status === "new" ? (
            <>
              <div>
                <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 text-[1.25rem]">هذا الطلب ينتظرك</h3>
                <p>إذا بدأت المراجعة، يعرف الطفل إنك تشوف طلبه.</p>
              </div>
              <div className="action-bar grid gap-3">
                <ErrorNote code={error} />
                <ActionButton className={MAIN} pending={pending} pendingText="لحظة…" onClick={() => act({ type: "review" }, "صار الطلب قيد المراجعة. اختر الموعد.")}>أبدأ المراجعة</ActionButton>
              </div>
            </>
          ) : null}

          {r.status === "in_review" ? (
            <>
              <div>
                <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 text-[1.25rem]">اختر موعد اللقاء</h3>
                <p>{r.appointmentWasCancelled && !done ? "ألغيت الموعد الأول، ورجع الطلب إلى «قيد المراجعة»." : "الطفل يشوف الموعد بعد ما تثبّته."}</p>
              </div>
              <SlotPicker groupRef={slots} requests={requests} now={now} value={slot} onChange={(s) => { setSlot(s); setMissing(false); clear(); }} />
              <div className="action-bar grid gap-3">
              <p role="status" className="font-medium tabular-nums max-wide:empty:hidden wide:min-h-7">{slot === null ? "" : `اخترت ${formatDateTime(slot)}`}</p>
              <ErrorNote>{missing ? "اختر وقت من الأوقات المتاحة أول." : error === "invalid_input" ? "هذا الوقت انحجز. اختر وقت ثاني." : undefined}</ErrorNote>
              {error && error !== "invalid_input" ? <ErrorNote code={error} /> : null}
              <ActionButton className={MAIN} pending={pending} pendingText="نثبّت الموعد…" onClick={schedule}>أثبّت الموعد</ActionButton>
              </div>
            </>
          ) : null}

          {r.status === "scheduled" && r.slot ? (
            <>
              <div>
                <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 text-[1.25rem]">{formatDateTime(r.slot)}</h3>
                <p>الموعد ثابت، والطفل يقدر يشوفه.</p>
              </div>
              <div className="grid items-end gap-3 sm:flex">
                <div className="action-bar grid gap-3">
                {ask ? null : <ErrorNote code={error} />}
                <ActionButton className={MAIN} pending={pending && !ask} pendingText="نسجّل…" onClick={() => (early ? askFor("met") : void act({ type: "met" }, "تسجّل اللقاء. اكتب ملاحظة المتابعة."))}>أسجّل أن اللقاء تم</ActionButton>
                </div>
                <button type="button" className="btn btn-quiet" onClick={() => { if (!pending) askFor("cancelAppointment"); }}>ألغي الموعد</button>
              </div>
            </>
          ) : null}

          {r.status === "met" ? (
            <>
              <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 text-[1.25rem]">باقي تكتب المتابعة</h3>
              <NoteField inputRef={note} label="ملاحظة المتابعة" hint="اكتب اللي اتفقتوا عليه، والخطوة الجاية إذا فيه. الطفل ما يشوفها." value={draft}
                onChange={(v) => { setDraft(v); if (v.trim()) setMissing(false); }} error={missing ? "اكتب ملاحظة المتابعة قبل إغلاق الطلب." : null} />
              <button type="button" className="btn btn-primary justify-self-start max-sm:w-full" onClick={tryClose}>أغلق الطلب</button>
            </>
          ) : null}

          {r.status === "closed" ? (
            <div>
              <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 mb-2 text-[1.0625rem]">ملاحظة المتابعة</h3>
              <p className="break-words whitespace-pre-wrap">{r.followUp || "انقفل الطلب بدون ملاحظة."}</p>
            </div>
          ) : null}

          {r.status === "cancelled" ? (
            <div>
              <h3 ref={next} tabIndex={-1} id="next-step" className="scroll-mt-16 text-[1.25rem]">الطفل ألغى الطلب</h3>
              <p>ما عليك شي. الطفل يقدر يطلب لقاء ثاني في أي وقت.</p>
            </div>
          ) : null}
          </div>
        </Panel>
      </div>

      <Panel id="log" title="سجل الطلب" className="self-start">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-5">
        <Fact term="وصل الطلب"><When at={r.createdAt} /></Fact>
        {r.slot && r.status !== "scheduled" ? <Fact term={r.status === "cancelled" ? "الموعد الملغى" : "موعد اللقاء"}><When at={r.slot} /></Fact> : null}
      </dl>
      </Panel>

      <ConfirmDialog open={ask === "cancelAppointment"} title={`إلغاء موعد ${r.childName}`} action="ألغي الموعد" pendingText="نلغي الموعد…"
        body="الطلب يرجع إلى «قيد المراجعة»، والطفل يعرف إن الموعد تغيّر. وتقدر تختار له موعد جديد."
        pending={pending} error={error} onClose={() => { setAsk(null); clear(); }} onConfirm={() => act({ type: "cancelAppointment" }, "ألغيت الموعد، ورجع الطلب إلى قيد المراجعة.")} />
      <ConfirmDialog open={ask === "met"} title="موعد اللقاء ما جاء بعد" action="أسجّل أن اللقاء تم" pendingText="نسجّل…"
        body={r.slot ? `الموعد ${formatDateTime(r.slot)}. سجّله الحين بس إذا تم اللقاء قبل وقته، لأنك ما تقدر ترجع عنه.` : ""}
        pending={pending} error={error} onClose={() => { setAsk(null); clear(); }} onConfirm={() => act({ type: "met" }, "تسجّل اللقاء. اكتب ملاحظة المتابعة.")} />
      <ConfirmDialog open={ask === "close"} title={`إغلاق طلب ${r.childName}`} action="أغلق الطلب" pendingText="نغلق الطلب…"
        body="ملاحظتك تنحفظ مع الطلب، وما تقدر تفتحه من جديد. والطفل يقدر يرسل طلب ثاني."
        pending={pending} error={error} onClose={() => { setAsk(null); clear(); }} onConfirm={() => act({ type: "close", followUp: draft }, "انقفل الطلب.")} />
    </article>
  );
}

function SlotPicker({ groupRef, requests, now, value, onChange }: {
  groupRef: React.Ref<HTMLFieldSetElement>; requests: MeetingRequest[]; now: number; value: number | null; onChange: (s: number) => void;
}) {
  const slots = nextSlots(dayKey(now)), days = [...new Set(slots.map(dayKey))];
  const taken = new Set(requests.flatMap((r) => (r.status === "scheduled" && r.slot ? [r.slot] : [])));
  return (
    <fieldset ref={groupRef} className="@container -mx-1.5 -my-1 min-w-0">
      <legend className="sr-only">الأوقات المتاحة</legend>
      <WeekGrid gap days={days} slots={slots} caption="الأيام والأوقات" cell={(t) => {
        if (t === undefined) return <span className="sr-only">غير متاح</span>;
        const busy = taken.has(t), on = value === t && !busy;
        return (
          <label className={`absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 text-[0.9375rem] leading-snug transition-colors duration-150 has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-ink ${busy ? "border-transparent bg-paper-2 text-ink-2" : on ? "border-ink bg-amber font-semibold text-amber-ink" : "border-line font-medium text-leaf hover:border-ink hover:bg-paper"}`}>
            <input type="radio" name="slot" className={`absolute inset-0 m-0 size-full opacity-0 ${busy ? "" : "cursor-pointer"}`} checked={on} disabled={busy} onChange={() => onChange(t)}
              aria-label={`${formatDateTime(t)}${busy ? "، محجوز" : ""}`} />
            {on ? <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4 10.500 4 4 8-9" /></svg> : null}
            <span aria-hidden>{busy ? "محجوز" : on ? "اخترته" : "متاح"}</span>
          </label>
        );
      }} />
    </fieldset>
  );
}
