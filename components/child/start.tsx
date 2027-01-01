"use client";
import { useState } from "react";
import { FeelingRing } from "@/components/feelings/FeelingRing";
import { ErrorNote, StepHeading } from "@/components/ui";
import type { Message } from "@/lib/domain/types";
import { Helper, House, Lock, Picture, PICTURES } from "./art";
import { CHOICES, digits, ENDINGS, feelingsLine, MOMENT, PARENT, STORY } from "./copy";
import { choose, go, saveCode, toggleFeeling, type Flow } from "./flow";
import { Body, Foot } from "./Panel";

/** In the order of the houses: Dad on the right, Mum on the left. */
const repliedBy = (messages: Message[]) => [...new Set(messages.filter((m) => m.status === "replied" || m.status === "planned").map((m) => m.to))].sort();
const inboxLabel = (messages: Message[]) => {
  const from = repliedBy(messages);
  const first = from[0];
  if (!first) return "رسائلي";
  return from.length === 1 ? `رسائلي، وفيها رد من ${PARENT[first].name}` : "رسائلي، وفيها ردود";
};
export function InboxLink({ messages }: { messages: Message[] }) {
  return <button type="button" className="child-link" onClick={() => go({ s: "inbox" })}>{inboxLabel(messages)}</button>;
}

/** An answer has come: the first thing to see on the way in. */
function ReplyChoice({ messages }: { messages: Message[] }) {
  return (
    <button type="button" className="child-choice clay-choice child-reply" onClick={() => go({ s: "inbox" })}>
      <span className="flex shrink-0 gap-1">{repliedBy(messages).map((p) => <House key={p} of={p} size={44} />)}</span>
      <span>{inboxLabel(messages)}</span>
    </button>
  );
}

export function Threshold({ flow, messages }: { flow: Flow; messages: Message[] }) {
  const answered = repliedBy(messages).length > 0;
  return (
    <>
      <Body label="البداية">
        <StepHeading step="threshold" className={MOMENT}>هذا فانوسك</StepHeading>
        <p>كل شعور تختاره يصير نور داخله، وأنت تقرر وين يروح.</p>
        {answered && <ReplyChoice messages={messages} />}
        <ul className="grid gap-3 text-[1.125rem] leading-[1.6]">
          <li className="flex gap-3"><Lock /><span>كلامك هنا خاص فيك. لا ماما ولا بابا يشوفونه إلا إذا ضغطت إرسال.</span></li>
          <li className="flex gap-3"><Helper /><span>إذا أرسلت كلام فيه خطر عليك، ممكن يقراه المرشد بدالهم ويساعدك. <span className="inline-block">للمساعدة الحين: <a href="tel:116111" className="-my-3 inline-block py-3 font-semibold underline underline-offset-4"><bdi>116111</bdi></a>.</span></span></li>
        </ul>
        {messages.length > 0 && !answered && <InboxLink messages={messages} />}
      </Body>
      <Foot>
        <button type="button" className="btn btn-child btn-primary" onClick={() => go(flow.code ? { s: "story", beat: 0 } : { s: "code" })}>خلّنا نبدأ</button>
      </Foot>
    </>
  );
}

/** Three different pictures, in order. The number on each tile shows the order. */
export function PictureGrid({ picked, onPick, describedBy }: { picked: string[]; onPick: (id: string) => void; describedBy?: string }) {
  return (
    <div role="group" aria-label="الصور" aria-describedby={describedBy} className="grid grid-cols-3 gap-2">
      {PICTURES.map((p) => {
        const at = picked.indexOf(p.id);
        return (
          <button key={p.id} type="button" className="child-tile" aria-pressed={at >= 0} aria-label={at >= 0 ? `${p.name}، رقم ${digits(at + 1)}` : p.name} onClick={() => onPick(p.id)}>
            <Picture id={p.id} />
            {at >= 0 && <span aria-hidden className="mark">{digits(at + 1)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function CodeSetup() {
  const [picked, setPicked] = useState<string[]>([]);
  const [missing, setMissing] = useState(false);
  const pick = (id: string) => {
    setMissing(false);
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < 3 ? [...now, id] : now));
  };
  const save = () => {
    if (picked.length < 3) { setMissing(true); return; }
    saveCode(picked.join("-")); go({ s: "story", beat: 0 });
  };
  return (
    <>
      <Body label="صورك السرية">
        <StepHeading step="code" kind="task">اختر 3 صور سرية</StepHeading>
        <p id="code-help" className="text-[1.125rem] leading-[1.6]">زر «إخفاء» فوق يخفي كل شي. وصورك بالترتيب ترجّعك.</p>
        <PictureGrid picked={picked} onPick={pick} describedBy="code-help" />
      </Body>
      <Foot>
        <ErrorNote>{missing ? `باقي ${3 - picked.length === 1 ? "صورة وحدة" : 3 - picked.length === 2 ? "صورتين" : "3 صور"}. أو كمّل بدون صور.` : null}</ErrorNote>
        <div className="child-pair">
          <button type="button" className="btn btn-child btn-primary !px-3" onClick={save}>أحفظ صوري</button>
          <button type="button" className="btn btn-child btn-quiet !px-3" onClick={() => { saveCode(null); go({ s: "story", beat: 0 }); }}>بدون صور</button>
        </div>
      </Foot>
    </>
  );
}

export function Story({ beat }: { beat: number }) {
  const { title, text } = STORY[beat]!;
  const asking = beat === 3;
  return (
    <>
      <Body label="قصة سارة">
        <StepHeading step={`story-${beat}`} kind="task">{title}</StepHeading>
        <p className="child-tale">{text}</p>
        {asking && (
          <div className="child-list">
            {CHOICES.map((c) => <button key={c.id} type="button" className="child-choice clay-choice" onClick={() => choose(c.id)}>{c.label}</button>)}
          </div>
        )}
      </Body>
      {!asking && (
        <Foot>
          <button type="button" className="btn btn-child btn-primary" onClick={() => go({ s: "story", beat: beat + 1 })}>وبعدين؟</button>
          {beat === 0 && <button type="button" className="btn btn-child btn-text" onClick={() => go({ s: "feelings" })}>أتخطى القصة</button>}
        </Foot>
      )}
    </>
  );
}

export function Ending({ flow }: { flow: Flow }) {
  const end = ENDINGS[flow.choice ?? "self"];
  return (
    <>
      <Body label="نهاية القصة">
        <StepHeading step="ending" className={MOMENT}>{end.title}</StepHeading>
        <p className="child-tale">{end.text}</p>
      </Body>
      <Foot><button type="button" className="btn btn-child btn-primary" onClick={() => go({ s: "feelings" })}>وأنت، كيف تحس اليوم؟</button></Foot>
    </>
  );
}

/** No paper here: the whole window is the lantern and the eight feelings around it. */
export function Feelings({ flow }: { flow: Flow }) {
  const [missing, setMissing] = useState(false);
  const none = flow.picks.length === 0;
  return (
    <div className="child-open child-in">
      <StepHeading step="feelings" kind="task">كيف تحس اليوم؟</StepHeading>
      <FeelingRing picks={flow.picks} onToggle={(id) => { setMissing(false); toggleFeeling(id); }} />
      <div className="child-open-foot">
        <p role="status">{feelingsLine(flow.picks)}</p>
        <ErrorNote>{missing && none ? "اختر شعور واحد على الأقل عشان نكمل." : null}</ErrorNote>
        <button type="button" className="btn btn-child btn-primary" onClick={() => (none ? setMissing(true) : go({ s: "support" }))}>أكمل</button>
      </div>
    </div>
  );
}
