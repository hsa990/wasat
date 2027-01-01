"use client";
import { useEffect, useRef, useState } from "react";
import { ActionButton, Announcer, ErrorNote, ERROR_TEXT, StepHeading } from "@/components/ui";
import { TEXT_MAX } from "@/lib/domain/service";
import { letters } from "@/lib/domain/text";
import type { MeetingRequest, Message, ParentId } from "@/lib/domain/types";
import { scene, type Direction } from "@/components/scene/bus";
import { Clock, House, Phone, Rest, Tree } from "./art";
import { joinFeelings, messageStatus, MOMENT, PARENT, requestStatus, STARTERS, WISHES } from "./copy";
import { askForMeeting, back, discard, draftKey, go, restoreDraft, send, setDraft, setNote, startWriting, toSupport, type Flow, type Kind } from "./flow";
import { Body, Foot } from "./Panel";
import { InboxLink } from "./start";

/** Same left-to-right order as the houses: in a right-to-left row the first button sits on the right, under Dad's house. */
export const PAIR: ParentId[] = ["dad", "mum"];

/** The place being pointed at lights up in the picture. A new screen under a resting mouse points at nothing. */
const point = (target: Direction["target"]) => { if (scene.get().shot === "support") scene.direct({ target }); };
export const points = (to: Direction["target"]) => ({
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => { if (!e.currentTarget.closest("[data-fresh]")) point(to); },
  onPointerDown: () => point(to), onFocus: () => point(to), onPointerLeave: () => point(null), onBlur: () => point(null),
});

export function Support({ flow, messages, active }: { flow: Flow; messages: Message[]; active?: MeetingRequest }) {
  return (
    <>
      <Body label="وش يساعدك">
        <StepHeading step="support" kind="task">وش يساعدك الحين؟</StepHeading>
        {flow.undo && (
          <p className="text-[1.125rem]">
            {flow.undo.kind ? "ألغينا الطلب، وما وصل لأحد." : "ألغينا الرسالة، وما وصلت لأحد."}{" "}
            <button type="button" className="child-link" onClick={restoreDraft}>{flow.undo.kind ? "أرجّع طلبي" : "أرجّع رسالتي"}</button>
          </p>
        )}
        <div className="child-list">
          <div className="child-pair">
            {PAIR.map((p) => (
              <button key={p} type="button" className="child-choice clay-choice child-parent" {...points(p)} onClick={() => startWriting(p)}><House of={p} size={52} /><span>كلّم {PARENT[p].name}</span></button>
            ))}
          </div>
          <button type="button" className="child-choice clay-choice" onClick={() => go({ s: "time" })}><Clock />أبغى أجلس مع ماما ولّا بابا</button>
          {active ? (
            <button type="button" className="child-choice clay-choice" {...points("counsellor")} onClick={() => go({ s: "request" })}>
              <Tree /><span>أتابع طلب اللقاء أو ألغيه<small>{requestStatus(active).short}</small></span>
            </button>
          ) : (
            <button type="button" className="child-choice clay-choice" {...points("counsellor")} onClick={() => go({ s: "note" })}><Tree />كلّم المرشد</button>
          )}
          <button type="button" className="child-choice clay-choice" onClick={() => go({ s: "bye" })}><Rest />يكفي اليوم</button>
        </div>
        {messages.length > 0 && <InboxLink messages={messages} />}
      </Body>
    </>
  );
}

const ROOM = 60;
function lengthProblem(text: string, required: boolean): string | null {
  const over = text.trim().length - TEXT_MAX;
  if (over > 0) return `كلامك أطول من المساحة. احذف ${letters(over)}.`;
  return required && !text.trim() ? "اكتب كلمة وحدة على الأقل." : null;
}
/** The number changes with every key; the spoken line only at 60, 20 and 0 left. */
function Counter({ id, text }: { id: string; text: string }) {
  const left = TEXT_MAX - text.trim().length;
  return (
    <>
      <p id={id} className="text-[1rem] text-ink-2 empty:hidden">{left > ROOM ? null : left >= 0 ? `باقي ${letters(left)}` : `زيادة ${letters(-left)}`}</p>
      <Announcer message={left > ROOM ? "" : left > 20 ? `باقي ${letters(ROOM)} أو أقل` : left > 0 ? `باقي ${letters(20)} أو أقل` : "خلصت المساحة"} />
    </>
  );
}

export function Write({ to, kind, flow }: { to: ParentId; kind?: Kind; flow: Flow }) {
  const key = draftKey(to, kind), text = flow.drafts[key];
  const box = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [asked, setAsked] = useState(false);
  const problem = asked || text.trim().length > TEXT_MAX ? lengthProblem(text, true) : null;

  useEffect(() => {
    if (caret.current === null) return;
    box.current?.focus();
    box.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text]);
  const insert = (words: string) => {
    const el = box.current!;
    const before = text.slice(0, el.selectionStart), after = text.slice(el.selectionEnd);
    const start = before && !/\s$/.test(before) ? `${before}\n` : before;
    caret.current = start.length + words.length;
    setDraft(key, start + words + after);
  };
  const review = () => {
    if (lengthProblem(text, true)) { setAsked(true); box.current?.focus(); return; }
    go({ s: "review", to, kind });
  };
  return (
    <>
      <Body label={kind ? "طلب وقت" : "كتابة الرسالة"}>
        <StepHeading step={`write-${key}`} kind="label"><span className="inline-flex items-center gap-2.5"><House of={to} size={34} />{kind ? `طلب ${PARENT[to].to}` : `رسالة ${PARENT[to].to}`}</span></StepHeading>
        <div className="grid gap-1.5">
          <label htmlFor="message" className={kind ? "font-semibold" : "sr-only"}>{kind ? "وش ودّكم تسوون سوا؟" : `رسالتك ${PARENT[to].to}`}</label>
          <textarea ref={box} id="message" className="field child-field" value={text} autoComplete="off" enterKeyHint="enter" placeholder={kind ? "مثلاً: نروح الحديقة" : "اكتب اللي في قلبك"}
            aria-invalid={problem ? true : undefined} aria-describedby="message-room message-error" onChange={(e) => setDraft(key, e.target.value)} />
          <Counter id="message-room" text={text} />
          <ErrorNote id="message-error">{problem}</ErrorNote>
        </div>
        <div role="group" aria-label={kind ? "أفكار" : "بدايات تساعدك"} className={kind ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"}>
          {kind ? WISHES.map((w) => <button key={w} type="button" className="btn btn-quiet !min-h-14 !px-1 !font-medium" onClick={() => setDraft(key, w)}>{w.replace("أبغى ", "")}</button>) : STARTERS.map((s) => <button key={s} type="button" className="btn btn-quiet !min-h-14 !px-4 !font-medium" onClick={() => insert(s)}>{s.trim()}…</button>)}
        </div>
      </Body>
      <Foot><button type="button" className="btn btn-child btn-primary" onClick={review}>{kind ? "أراجع طلبي" : "أراجع رسالتي"}</button></Foot>
    </>
  );
}

export function Review({ to, kind, flow }: { to: ParentId; kind?: Kind; flow: Flow }) {
  const paper = useRef<HTMLDivElement>(null);
  /** The part of the letter that is on screen: a long one scrolls inside the sheet. */
  const seen = () => {
    const p = paper.current!.getBoundingClientRect(), b = paper.current!.closest(".panel-body")!.getBoundingClientRect();
    const top = Math.max(p.top, b.top, 0), bottom = Math.min(p.bottom, b.bottom, innerHeight);
    return bottom - top > 20 ? new DOMRect(p.x, top, p.width, bottom - top) : undefined;
  };
  return (
    <>
      <Body label={kind ? "مراجعة الطلب" : "مراجعة الرسالة"}>
        <StepHeading step="review" kind="task">{kind ? "جاهز يروح؟" : "جاهزة تروح؟"}</StepHeading>
        <div ref={paper} className="child-paper grid gap-2">
          <p className="flex items-center gap-2 font-semibold"><House of={to} size={30} />{kind ? `أبغى أجلس مع ${PARENT[to].name}` : PARENT[to].to}</p>
          <p className="child-words" dir="auto">{flow.drafts[draftKey(to, kind)].trim()}</p>
        </div>
        <p className="text-[1.125rem] leading-[1.6]">ما راح نرسل اختياراتك من القصة ولا مشاعرك.</p>
      </Body>
      <Foot>
        <ErrorNote>{flow.sendError ? (flow.sendError === "offline" ? (kind ? "انقطع الاتصال، وما وصل الطلب. كلامك محفوظ هنا." : "انقطع الاتصال، وما وصلت الرسالة. كلامك محفوظ هنا.") : flow.sendError === "active_request" ? `عندك طلب ${PARENT[to].to} من قبل. تلقاه في «رسائلي».` : ERROR_TEXT[flow.sendError]) : null}</ErrorNote>
        <ActionButton className="btn btn-child btn-primary" pending={flow.sending} pendingText={kind ? "نرسله الحين" : "نرسلها الحين"} onClick={() => void send(seen())}>{flow.sendError ? "أحاول مرة ثانية" : kind ? "أرسل الطلب" : "أرسل الرسالة"}</ActionButton>
        <div className="child-pair">
          <button type="button" className="btn btn-child btn-quiet" onClick={back}>أعدّل</button>
          <button type="button" className="btn btn-child btn-quiet" onClick={() => discard(to, kind)}>ألغي</button>
        </div>
      </Foot>
    </>
  );
}

function Missing({ step, children }: { step: string; children: React.ReactNode }) {
  return (
    <>
      <Body label="غير موجود"><StepHeading step={step} kind="task">{children}</StepHeading></Body>
      <Foot><button type="button" className="btn btn-child btn-primary" onClick={toSupport}>أرجع للخيارات</button></Foot>
    </>
  );
}

/** While the lantern flies there is nothing to read or press: the child watches it go. */
export function OnTheWay({ to, asks = false }: { to: ParentId | "counsellor"; asks?: boolean }) {
  return <Body label="في الطريق"><StepHeading step="way" className="text-[1.375rem] font-semibold leading-[1.5]">{to === "counsellor" ? "طلبك في الطريق للمرشد" : `${asks ? "طلبك" : "رسالتك"} في الطريق ${PARENT[to].to}`}</StepHeading></Body>;
}

/** One message: just sent, waiting, read or answered. The words follow the live status. */
export function MessageView({ message: m, justSent }: { message?: Message; justSent: boolean }) {
  if (!m) return <Missing step="missing">هذي الرسالة ما عادت هنا</Missing>;
  const who = PARENT[m.to];
  if (m.reply) {
    return (
      <>
        <Body label="الرد">
          <StepHeading step={`reply-${m.id}`} className={MOMENT}><span className="inline-flex items-center gap-2.5"><House of={m.to} size={34} />رد {who.name}</span></StepHeading>
          <p className="child-words child-letter" dir="auto">{m.reply.text}</p>
          <div className="grid gap-1 border-t-2 border-rule pt-3.5">
            <h2 className="text-[1.125rem]">رسالتك</h2>
            <p className="whitespace-pre-wrap text-[1.125rem]" dir="auto">{m.text}</p>
          </div>
        </Body>
        <Foot>
          <button type="button" className="btn btn-child btn-primary" onClick={() => startWriting(m.to)}>أكتب {who.to}</button>
          <button type="button" className="btn btn-child btn-text" onClick={toSupport}>أرجع للخيارات</button>
        </Foot>
      </>
    );
  }
  const read = m.status === "read";
  return (
    <>
      <Body label="رسالتك">
        <StepHeading step={`sent-${m.id}`} className={MOMENT}>{m.status === "sent" ? `وصلت رسالتك ${who.to}.` : messageStatus(m)}</StepHeading>
        <p role="status">{read ? "الكبار أحيان ياخذون وقت." : "إذا جاك رد، بتلقاه في «رسائلي»."}</p>
        <div className="child-rule grid gap-1">
          <h2 className="text-[1.125rem]">رسالتك</h2>
          <p className="whitespace-pre-wrap" dir="auto">{m.text}</p>
        </div>
      </Body>
      <Foot>
        {justSent ? (
          <>
            <button type="button" className="btn btn-child btn-primary" onClick={() => go({ s: "bye" })}>يكفي اليوم</button>
            <button type="button" className="btn btn-child btn-text" onClick={toSupport}>أرجع للخيارات</button>
          </>
        ) : <button type="button" className="btn btn-child btn-primary" onClick={toSupport}>أرجع للخيارات</button>}
      </Foot>
    </>
  );
}

const HELP = [
  { name: "مساندة الطفل", number: "116111", when: "كل يوم من 7 الصباح إلى 11 الليل" },
  { name: "بلاغات العنف الأسري", number: "1919", when: "في أي وقت، ليل ونهار" },
  { name: "الطوارئ", number: "911", when: "إذا فيه خطر الحين" },
];
export function Held({ from, text, reviewed = false }: { from: "message" | "request"; text?: string; reviewed?: boolean }) {
  return (
    <>
      <Body label="وصل كلامك للمرشد">
        <StepHeading step="held">شكراً إنك قلت لنا.</StepHeading>
        <p>هذا الكلام مهم، ووصل للمرشد عشان يساعدك. ما أرسلناه لماما ولا بابا.</p>
        {from === "request" && <p>وطلب الموعد وصل، والمرشد بيختار لك وقت.</p>}
        <div className="grid gap-2 min-[900px]:gap-3">
          <h2 className="text-[1.25rem] min-[900px]:leading-[1.55]">إذا ما تحس بأمان الحين، اتصل أو روح لشخص كبير تثق فيه.</h2>
          <ul className="child-list child-help">
            {HELP.map((h) => (
              <li key={h.number}>
                <a href={`tel:${h.number}`} className="child-choice clay-choice"><Phone /><span>{h.name} <bdi>{h.number}</bdi><small>{h.when}</small></span></a>
              </li>
            ))}
          </ul>
        </div>
        <p>{reviewed ? "المرشد قرأ كلامك." : "المرشد بيقرأ كلامك، وممكن ياخذ وقت."} وممكن يطلب مساعدة من ناس شغلهم حماية الأطفال.</p>
        {from === "message" && <p>إذا كنت تقصد شي ثاني، تقدر تكتب رسالة جديدة.</p>}
        {text && (
          <div className="grid gap-1 border-t-2 border-rule pt-3.5">
            <h2 className="text-[1.125rem]">كلامك</h2>
            <p className="whitespace-pre-wrap text-[1.125rem]" dir="auto">{text}</p>
          </div>
        )}
      </Body>
      <Foot><button type="button" className="btn btn-child btn-primary" onClick={toSupport}>أرجع للخيارات</button></Foot>
    </>
  );
}

export function MeetingNote({ flow }: { flow: Flow }) {
  const problem = lengthProblem(flow.note, false);
  const box = useRef<HTMLTextAreaElement>(null);
  const error = flow.sendError === "offline" ? "انقطع الاتصال، وما وصل الطلب. كلامك محفوظ هنا."
    : flow.sendError ? ERROR_TEXT[flow.sendError] : null;
  return (
    <>
      <Body label="طلب لقاء">
        <StepHeading step="note" kind="task"><span className="inline-flex items-center gap-2.5"><Tree size={34} />لقاء مع المرشد</span></StepHeading>
        <p>المرشد يسمعك، وطلبك يوصل له هو بس.</p>
        <div className="grid gap-1.5">
          <label htmlFor="note" className="font-semibold">تحب تكتب له شي؟ مو لازم.</label>
          <textarea ref={box} id="note" className="field child-field" value={flow.note} autoComplete="off" aria-invalid={problem ? true : undefined} aria-describedby="note-room note-error" onChange={(e) => setNote(e.target.value)} />
          <Counter id="note-room" text={flow.note} />
          <ErrorNote id="note-error">{problem}</ErrorNote>
        </div>
      </Body>
      <Foot>
        <ErrorNote>{error}</ErrorNote>
        <ActionButton className="btn btn-child btn-primary" pending={flow.sending} pendingText="نرسله الحين" onClick={() => { if (problem) box.current?.focus(); else void askForMeeting(); }}>
          {flow.sendError ? "أحاول مرة ثانية" : "أرسل الطلب"}
        </ActionButton>
      </Foot>
    </>
  );
}

export function Bye({ flow }: { flow: Flow }) {
  return (
    <>
      <Body label="نهاية اليوم">
        <StepHeading step="bye" className={MOMENT}>يكفي لليوم</StepHeading>
        <p>{flow.picks.length > 0 ? `اليوم كان في فانوسك ${joinFeelings(flow.picks)}.` : "اليوم أخذت وقت لنفسك."} شكراً إنك سمعت قلبك.</p>
        <p>تقدر ترجع لفانوسك متى ما تحب، وتختار شعورك من جديد.</p>
      </Body>
      <Foot><button type="button" className="btn btn-child btn-quiet" onClick={toSupport}>أرجع للخيارات</button></Foot>
    </>
  );
}