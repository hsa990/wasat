"use client";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import type { ErrorCode, RequestStatus } from "@/lib/domain/types";
import { ActionButton, ErrorNote, formatTime } from "@/components/ui";
import { formatDay, HELPLINES, PATH, STATUS } from "./text";

export type Selection = { kind: "r" | "a"; id: string } | null;
const withKey = (e: React.MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
/** A real link, so it can open in a new tab, that otherwise changes only the selection. */
export const openLink = (s: NonNullable<Selection>, onSelect: (s: Selection) => void) => ({
  href: `?${s.kind}=${s.id}`,
  onClick: (e: React.MouseEvent) => { if (withKey(e)) return; e.preventDefault(); onSelect(s); },
});

const PAGE_CSS = `html{background:#fff6e6;scroll-padding-top:88px}
@media (max-width:899.98px) and (min-height:521px){html:has(.action-bar){scroll-padding-bottom:150px}.has-bar:has(.action-bar){padding-bottom:150px}
.action-bar{position:fixed;inset-inline:0;bottom:0;z-index:10;background:var(--color-paper);border-top:1px solid var(--color-rule);padding:12px 20px max(12px,env(safe-area-inset-bottom))}}`;

/** Daytime surface. The inline style also covers the overscroll area and disappears with the page. */
export function Shell({ today, overview, children }: { today?: string; overview?: { current: boolean; onOpen: () => void }; children: React.ReactNode }) {
  return (
    <div className="relative z-[1] flex min-h-svh flex-col bg-paper wide:h-svh">
      <style>{PAGE_CSS}</style>
      <header className="on-night sticky top-0 z-20 flex h-16 shrink-0 items-center gap-4 bg-night ps-5 pe-[80px] wide:ps-8 wide:pe-[96px]">
        <Link href="/" aria-label="وَسَط، الصفحة الرئيسية" className="-mx-2 flex min-h-11 items-center px-2 text-[1.5rem] leading-none font-bold text-paper no-underline">وَسَط</Link>
        <span className="h-6 w-px bg-paper/35" aria-hidden />
        <h1 className="text-[1.0625rem] font-medium">مساحة المرشد</h1>
        <a href="/counsellor" aria-current={overview?.current ? "page" : undefined} onClick={(e) => { if (!overview || withKey(e)) return; e.preventDefault(); overview.onOpen(); }}
          className="relative ms-4 hidden h-16 items-center px-3 text-paper no-underline after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] hover:underline hover:underline-offset-8 focus-visible:-outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:no-underline aria-[current=page]:after:bg-amber wide:flex">نظرة عامة</a>
        {today ? <p className="ms-auto hidden text-[0.9375rem] text-paper/85 wide:block">{today}</p> : null}
      </header>
      {children}
    </div>
  );
}

const Bone = ({ className }: { className: string }) => <span className={`block rounded-lg bg-ink/10 ${className}`} />;
/** Appears only if loading takes long enough to notice. */
export function Loading() {
  return (
    <main className="grid flex-1 wide:grid-cols-[clamp(300px,26vw,360px)_1fr]" aria-busy="true">
      <p role="status" className="sr-only">نحمّل الطلبات</p>
      <div aria-hidden className="grid content-start gap-7 border-e border-rule bg-paper-2 p-6 opacity-0" style={{ animation: "wasat-show 200ms 250ms forwards" }}>
        <style>{"@keyframes wasat-show{to{opacity:1}}"}</style>
        <Bone className="h-6 w-28" />
        {[0, 1, 2].map((i) => <div key={i} className="grid gap-3"><Bone className="h-5 w-2/5" /><Bone className="h-4 w-3/5" /></div>)}
      </div>
    </main>
  );
}

const FILL: Partial<Record<RequestStatus, number>> = { new: 0, in_review: 0.25, scheduled: 0.5, met: 0.75, closed: 1 };
/** A dial that fills as the request moves on. The word next to it carries the meaning. */
export function StatusLabel({ status, className = "" }: { status: RequestStatus; className?: string }) {
  const fill = FILL[status];
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg aria-hidden width="18" height="18" viewBox="0 0 20 20" className="shrink-0">
        <circle cx="10" cy="10" r="8.5" fill={status === "new" ? "var(--color-amber)" : "none"} stroke="currentColor" strokeWidth="2" />
        {fill ? <circle cx="10" cy="10" r="3" fill="none" stroke="currentColor" strokeWidth="6" pathLength="1" strokeDasharray={`${fill} 1`} transform="rotate(-90 10 10)" /> : null}
        {status === "cancelled" ? <path d="M6 10h8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /> : null}
      </svg>
      {STATUS[status]}
    </span>
  );
}

/** Where this request is on its way from arrival to closing. */
export function RequestPath({ status }: { status: RequestStatus }) {
  const at = PATH.indexOf(status);
  return (
    <ol className="grid grid-cols-5" aria-label="مراحل الطلب">
      {PATH.map((s, i) => {
        const done = i < at || status === "closed", current = i === at;
        return (
          <li key={s} aria-current={current ? "step" : undefined} className="relative grid content-start justify-items-start gap-2">
            {i < PATH.length - 1 ? <span aria-hidden className={`absolute start-6 end-0 top-[11px] h-0.5 ${i < at ? "bg-ink" : "bg-ink/20"}`} /> : null}
            <span aria-hidden className={`grid size-6 place-items-center rounded-full border-2 ${done ? "border-ink bg-ink text-paper" : current ? "border-ink bg-amber" : "border-line bg-paper"}`}>
              {done ? <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.500 6.500 5 9l4.500-6" /></svg> : null}
            </span>
            <span className={`text-[0.875rem] leading-snug ${current ? "font-semibold @max-[19rem]:whitespace-nowrap" : "text-ink-2 @max-[19rem]:sr-only"} @min-[19rem]:pe-1.5`}>{STATUS[s]}{i < at ? <span className="sr-only">، اكتملت</span> : null}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** White surface with an optional title row. Never put one inside another. */
export function Panel({ title, id, tone = "plain", className = "", bodyClass = "p-4 wide:p-6", children }: {
  title?: React.ReactNode; id: string; tone?: "plain" | "act"; className?: string; bodyClass?: string; children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col rounded-[20px] bg-white ${tone === "act" ? "border-2 border-ink" : "border border-rule"} ${className}`}>
      {title ? <h3 id={id} className="flex min-h-12 shrink-0 items-center border-b border-rule px-4 py-2 text-[1.0625rem] wide:px-6">{title}</h3> : null}
      <div className={`flex-1 ${bodyClass}`}>{children}</div>
    </section>
  );
}

/** What the last action did, for the eyes. The same sentence is announced, so it is hidden from screen readers. */
export function DoneLine({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p aria-hidden className="mb-3 flex items-start gap-2 font-medium text-leaf">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-1 shrink-0"><path d="m4 10.500 4 4 8-9" /></svg>{children}
    </p>
  );
}

export function Helplines() {
  return (
    <Panel id="helplines" title="جهات رسمية للتواصل" bodyClass="px-4 wide:px-6">
      <ul className="divide-y divide-rule">
        {HELPLINES.map((h) => (
          <li key={h.number}>
            <a href={`tel:${h.number}`} className="flex min-h-16 items-center gap-3 py-2 text-ink no-underline hover:underline hover:underline-offset-4">
              <span className="w-[5rem] shrink-0 text-right text-[1.375rem] font-semibold tabular-nums" dir="ltr">{h.number}</span>
              <span className="min-w-0 leading-snug"><span className="block font-medium">{h.name}</span><span className="text-[0.9375rem] text-ink-2">{h.hours}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The same numbers as one quiet line, for the overview. */
export function HelplineRow() {
  return (
    <section aria-labelledby="helpline-row" className="flex flex-wrap items-center gap-x-8 gap-y-1 border-t border-rule pt-4">
      <h3 id="helpline-row" className="text-[0.9375rem] font-medium text-ink-2">جهات رسمية للتواصل</h3>
      {HELPLINES.map((h) => (
        <a key={h.number} href={`tel:${h.number}`} title={h.hours} className="flex min-h-12 items-center gap-2 text-ink no-underline hover:underline hover:underline-offset-4">
          <span className="text-[1.125rem] font-semibold tabular-nums" dir="ltr">{h.number}</span><span className="text-[0.9375rem]">{h.name}</span><span className="sr-only">، {h.hours}</span>
        </a>
      ))}
    </section>
  );
}

/** Text the child wrote, set apart from everything the tool says. */
export function ChildWords({ children }: { children: string }) {
  return <blockquote className="rounded-2xl bg-paper-2 px-5 py-4 text-[1.1875rem] leading-[1.8] break-words whitespace-pre-wrap wide:px-6 wide:py-5">{children}</blockquote>;
}

export function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return <div><dt className="text-[0.9375rem] text-ink-2">{term}</dt><dd className="font-medium tabular-nums">{children}</dd></div>;
}

export function When({ at }: { at: number }) {
  return <>{formatDay(at)}<span className="block">{formatTime(at)}</span></>;
}

export function NoteField({ label, hint, value, onChange, error, inputRef }: {
  label: string; hint: string; value: string; onChange: (v: string) => void; error: string | null; inputRef: React.Ref<HTMLTextAreaElement>;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="font-medium">{label}</label>
      <p id={`${id}-hint`} className="mb-2 text-[0.9375rem] text-ink-2">{hint}</p>
      <textarea ref={inputRef} id={id} rows={3} maxLength={600} required value={value} onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={`${id}-hint ${id}-error`} className="field block [field-sizing:content] min-h-28" />
      <div className="mt-2"><ErrorNote id={`${id}-error`}>{error}</ErrorNote></div>
    </div>
  );
}

/** Stays open while the action runs, so its outcome is always seen. Chrome ignores a second cancelled Esc, hence both guards. */
export function ConfirmDialog({ open, title, body, action, pendingText, pending, error, onConfirm, onClose }: {
  open: boolean; title: string; body: string; action: string; pendingText: string; pending: boolean; error: ErrorCode | null;
  onConfirm: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null), back = useRef<HTMLButtonElement>(null), id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); back.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={`${id}-t`} aria-describedby={`${id}-b`} onClose={() => { if (pending) ref.current?.showModal(); else onClose(); }}
      onCancel={(e) => { if (pending) e.preventDefault(); }} onKeyDown={(e) => { if (pending && e.key === "Escape") e.preventDefault(); }}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[20px] bg-paper p-6 text-ink wide:p-8">
      <h2 id={`${id}-t`} className="text-[1.375rem]">{title}</h2>
      <p id={`${id}-b`} className="mt-2">{body}</p>
      <div className="mt-3"><ErrorNote code={error}>{error === "offline" ? "انقطع الاتصال، وما تغيّر شي. جرّب مرة ثانية." : undefined}</ErrorNote></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <ActionButton pending={pending} pendingText={pendingText} onClick={onConfirm}>{action}</ActionButton>
        <button ref={back} type="button" className="btn btn-quiet" aria-disabled={pending || undefined} onClick={() => { if (!pending) onClose(); }}>تراجع</button>
      </div>
    </dialog>
  );
}
