"use client";
import { useEffect, useRef, useState } from "react";
import type { MeetingRequest, RiskAlert } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { useAction } from "@/components/ui";
import { AlertIcon } from "./List";
import { ChildWords, ConfirmDialog, DoneLine, Fact, Helplines, NoteField, openLink, Panel, When, type Selection } from "./parts";

const CLOSED = "انقفل التنبيه، وانحفظ السبب.";

export default function AlertDetail({ alert: a, source, headingRef, draft, setDraft, announce, onSelect }: {
  alert: RiskAlert; source: MeetingRequest | undefined; headingRef: React.Ref<HTMLHeadingElement>;
  draft: string; setDraft: (v: string) => void; announce: (m: string) => void; onSelect: (s: Selection) => void;
}) {
  const { run, pending, error, clear } = useAction(() => api.counsellor.closeAlert(a.id, draft));
  const [asking, setAsking] = useState(false), [missing, setMissing] = useState(false), [done, setDone] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), closed = useRef<HTMLHeadingElement>(null), seen = useRef(a.status);
  useEffect(() => {
    if (asking || seen.current === a.status) return;
    seen.current = a.status;
    closed.current?.focus();
  }, [a.status, asking]);

  const tryClose = () => {
    clear();
    if (!draft.trim()) { setMissing(true); field.current?.focus(); return; }
    setAsking(true);
  };
  const confirm = async () => {
    const result = await run();
    if (result?.ok) { setAsking(false); setDone(true); announce(CLOSED); }
  };

  return (
    <article className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_320px] @3xl:grid-rows-[auto_auto_1fr]">
      <header className="@3xl:col-span-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-[1.75rem] wide:text-[2rem]">تنبيه بخصوص {a.childName}</h2>
        {a.status === "open"
          ? <p className="mt-1 flex items-center gap-2 font-medium text-danger"><AlertIcon />مفتوح، ويحتاج منك قراءة وقرار</p>
          : <p className="mt-1 text-ink-2">مغلق</p>}
      </header>

      <Panel id="held-text" title="كلام الطفل">
          <ChildWords>{a.text}</ChildWords>
          <p className="mt-3 text-[0.9375rem] text-ink-2">
            {a.source === "message" ? "انكتب في رسالة للأهل. وقّفنا الرسالة، وما وصلت لأي أحد منهم." : "انكتب مع طلب لقاء، والطلب وصلك بعد."}
            {" "}التنبيه آلي ويعتمد على كلمات في النص، وممكن يغلط، فالقرار لك.
          </p>
          {source ? (
            <a {...openLink({ kind: "r", id: source.id }, onSelect)} className="btn btn-quiet mt-3 max-sm:w-full">أفتح طلب اللقاء</a>
          ) : null}
      </Panel>

      {/* Beside the text on wide screens; on a phone the numbers come before the closing form. */}
      <aside className="grid content-start gap-6 @3xl:col-start-2 @3xl:row-span-2 @3xl:row-start-2">
        {a.status === "open" ? <Helplines /> : null}
        <Panel id="log" title="سجل التنبيه">
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-5">
            <Fact term="وصل التنبيه"><When at={a.createdAt} /></Fact>
            {a.closedAt ? <Fact term="انقفل"><When at={a.closedAt} /></Fact> : null}
          </dl>
        </Panel>
      </aside>

      {a.status === "open" ? (
        <Panel id="close-alert" tone="act" className="self-start">
          <div className="grid gap-4">
            <h3 id="close-alert" className="text-[1.25rem]">بعد ما تتعامل مع التنبيه</h3>
            <NoteField inputRef={field} label="سبب الإغلاق" hint="مثال: كلّمت الطفل وتطمّنت عليه، أو حوّلت الحالة لجهة رسمية." value={draft}
              onChange={(v) => { setDraft(v); if (v.trim()) setMissing(false); }} error={missing ? "اكتب سبب الإغلاق أولاً. التنبيه ما ينغلق بدونه." : null} />
            <button type="button" className="btn btn-primary justify-self-start max-sm:w-full" onClick={tryClose}>أغلق التنبيه</button>
          </div>
        </Panel>
      ) : (
        <Panel id="close-reason" className="self-start">
          <DoneLine>{done ? CLOSED : null}</DoneLine>
          <h3 ref={closed} tabIndex={-1} id="close-reason" className="mb-2 scroll-mt-16 text-[1.0625rem]">سبب الإغلاق</h3>
          <p className="break-words whitespace-pre-wrap">{a.reason}</p>
        </Panel>
      )}

      <ConfirmDialog open={asking} title={`إغلاق التنبيه بخصوص ${a.childName}`} action="أغلق التنبيه" pendingText="نغلق التنبيه…"
        body="التنبيه ينتقل إلى «المنتهية» مع السبب اللي كتبته، وما تقدر تفتحه من جديد."
        pending={pending} error={error} onClose={() => { setAsking(false); clear(); }} onConfirm={confirm} />
    </article>
  );
}
