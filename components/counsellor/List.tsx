"use client";
import { useEffect, useState } from "react";
import type { MeetingRequest, RiskAlert } from "@/lib/domain/types";
import { formatDateTime } from "@/components/ui";
import { openLink, StatusLabel, type Selection } from "./parts";
import { ago, alertCount, alertOrigin, byUrgency, isDone, PRIVATE_NOTE } from "./text";

export const rowId = (s: NonNullable<Selection>) => `row-${s.kind}-${s.id}`;

function Row({ kind, id, name, time, selected, onSelect, urgent = false, children }: {
  /** An open alert. On a phone this list is the whole screen, so there it stands on its own ground. */
  urgent?: boolean;
  kind: "r" | "a"; id: string; name: string; time: string; selected: boolean; onSelect: (s: Selection) => void; children: React.ReactNode;
}) {
  return (
    <li>
      <a id={rowId({ kind, id })} {...openLink({ kind, id }, onSelect)} aria-current={selected ? "true" : undefined}
        className={`relative grid content-center gap-0.5 rounded-2xl border-2 px-4 py-3 max-wide:min-h-[76px] text-ink no-underline transition-colors duration-150 ${selected ? "border-ink bg-white forced-colors:border-[Highlight]" : urgent ? "border-transparent max-wide:bg-alert hover:bg-paper forced-colors:border-[Canvas]" : "border-transparent hover:bg-paper forced-colors:border-[Canvas]"}`}>
        <span className="flex items-baseline justify-between gap-3">
          <span className={`text-[1.25rem] wide:text-[1.125rem] ${selected || urgent ? "font-semibold" : "font-medium"}`}>{name}</span>
          <span className="shrink-0 text-[0.875rem] text-ink-2 tabular-nums">{time}</span>
        </span>
        <span className="text-[0.9375rem] leading-relaxed text-ink-2">{children}</span>
      </a>
    </li>
  );
}

export function AlertIcon({ size = 20 }: { size?: number }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M12 3.500 22 20.500H2z" /><path d="M12 10v4.500M12 17.400v.1" /></svg>;
}

export default function List({ requests, alerts, selection, onSelect, now }: {
  requests: MeetingRequest[]; alerts: RiskAlert[]; selection: Selection; onSelect: (s: Selection) => void; now: number;
}) {
  const open = alerts.filter((a) => a.status === "open"), closedAlerts = alerts.filter((a) => a.status === "closed");
  const active = requests.filter((r) => !isDone(r)).sort(byUrgency), done = requests.filter(isDone);
  const is = (kind: "r" | "a", id: string) => selection?.kind === kind && selection.id === id;
  const inDone = closedAlerts.some((a) => is("a", a.id)) || done.some((r) => is("r", r.id));
  const [showDone, setShowDone] = useState(inDone);
  useEffect(() => { if (inDone) setShowDone(true); }, [inDone]);
  const next = active.filter((r) => r.status === "scheduled" && r.slot && r.slot > now)[0];
  const doneCount = done.length + closedAlerts.length;
  return (
    <nav aria-label="التنبيهات والطلبات" className="flex min-h-full flex-1 flex-col gap-8 px-3 pt-6 pb-8 wide:border-e wide:border-rule wide:px-4">
      <section aria-labelledby="open-alerts">
        {open.length ? (
          <>
            <h2 id="open-alerts" tabIndex={-1} className="mb-2 flex items-center gap-2 px-4 text-[1.25rem] text-danger wide:text-[1.0625rem]"><AlertIcon /><span className="wide:hidden">{alertCount(open.length)}</span><span className="hidden wide:inline">التنبيهات ({open.length})</span></h2>
            <ul className="grid gap-1">
              {open.map((a) => <Row key={a.id} urgent kind="a" id={a.id} name={a.childName} time={ago(a.createdAt, now)} selected={is("a", a.id)} onSelect={onSelect}>{alertOrigin(a)}</Row>)}
            </ul>
          </>
        ) : (
          <>
            <h2 id="open-alerts" tabIndex={-1} className="px-4 text-[1.0625rem]">التنبيهات</h2>
            <p className="px-4 text-[0.9375rem] text-ink-2">ما فيه تنبيهات مفتوحة.</p>
          </>
        )}
      </section>

      {next ? (
        <a {...openLink({ kind: "r", id: next.id }, onSelect)} className="on-night flex min-h-16 flex-wrap items-center justify-between gap-x-4 rounded-[20px] bg-night-2 px-4 py-3 text-paper no-underline wide:hidden">
          <span><span className="block text-[0.9375rem]">الموعد الجاي</span><span className="text-[1.125rem] font-semibold">{next.childName}</span></span>
          <span className="font-medium tabular-nums">{formatDateTime(next.slot!)}</span>
        </a>
      ) : null}

      <section aria-labelledby="active-requests">
        <h2 id="active-requests" className="mb-2 px-4 text-[1.0625rem]">طلبات اللقاء</h2>
        {active.length ? (
          <ul className="grid gap-1">
            {active.map((r) => (
              <Row key={r.id} kind="r" id={r.id} name={r.childName} time={ago(r.createdAt, now)} selected={is("r", r.id)} onSelect={onSelect}>
                <StatusLabel status={r.status} />
                {r.status === "scheduled" && r.slot ? <span className={r === next ? "hidden wide:block" : "block"}>{formatDateTime(r.slot)}</span> : null}
              </Row>
            ))}
          </ul>
        ) : <p className="px-4 text-[0.9375rem] text-ink-2">ما فيه طلبات الحين. إذا طلب طفل لقاء، يطلع لك هنا.</p>}
      </section>

      {doneCount ? (
        <details open={showDone} onToggle={(e) => setShowDone(e.currentTarget.open)} className="group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 text-[0.9375rem] font-medium text-ink-2 hover:bg-paper [&::-webkit-details-marker]:hidden">
            <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-150 group-open:-rotate-90"><path d="M9 2.500 4.500 7 9 11.500" /></svg>
            المنتهية ({doneCount})
          </summary>
          <ul className="mt-1 grid gap-1">
            {closedAlerts.map((a) => <Row key={a.id} kind="a" id={a.id} name={a.childName} time={ago(a.closedAt ?? a.createdAt, now)} selected={is("a", a.id)} onSelect={onSelect}>تنبيه مغلق</Row>)}
            {done.map((r) => <Row key={r.id} kind="r" id={r.id} name={r.childName} time={ago(r.createdAt, now)} selected={is("r", r.id)} onSelect={onSelect}><StatusLabel status={r.status} /></Row>)}
          </ul>
        </details>
      ) : null}

      <p className="mt-auto px-4 text-[0.9375rem] text-ink-2">{PRIVATE_NOTE}</p>
    </nav>
  );
}
