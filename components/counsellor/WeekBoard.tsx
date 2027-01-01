import type { MeetingRequest } from "@/lib/domain/types";
import { nextSlots } from "@/lib/domain/service";
import { formatTime } from "@/components/ui";
import { openLink, type Selection } from "./parts";
import { dayKey, dayMonth, dayName } from "./text";

const timeOfDay = (t: number) => t - dayKey(t);

/** Days across, times down. Both the board and the slot picker are drawn on it. */
export function WeekGrid({ days, slots, caption, gap = false, className = "", cell }: {
  days: number[]; slots: number[]; caption: string; gap?: boolean; className?: string; cell: (slot: number | undefined, day: number) => React.ReactNode;
}) {
  const times = [...new Map(slots.map((s) => [timeOfDay(s), s]))].sort((a, b) => a[0] - b[0]);
  const line = gap ? "" : "border-t border-rule";
  return (
    <table className={`w-full table-fixed text-center tabular-nums ${gap ? "border-separate border-spacing-x-1.5 border-spacing-y-2 @md:border-spacing-x-2.5" : "border-separate border-spacing-0"} ${className}`}>
      <caption className="sr-only">{caption}</caption>
      <colgroup><col className="w-14" />{days.map((d) => <col key={d} />)}</colgroup>
      <thead>
        <tr className={gap ? "" : "h-14"}>
          <th scope="col"><span className="sr-only">الوقت</span></th>
          {days.map((d) => (
            <th key={d} scope="col" className={`px-1 leading-snug font-normal ${gap ? "" : "pb-2"}`}>
              <span className="block text-[1rem] font-semibold">{dayName(d)}</span><span className="block text-[0.875rem] text-ink-2">{dayMonth(d)}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {times.map(([key, sample]) => (
          <tr key={key} className={gap ? "h-16" : "h-14"}>
            <th scope="row" className={`text-[0.875rem] font-normal whitespace-nowrap text-ink-2 ${line}`}>{formatTime(sample)}</th>
            {days.map((d) => <td key={d} className={`relative ${gap ? "h-16" : "h-14"} p-0 ${line}`}>{cell(slots.find((s) => dayKey(s) === d && timeOfDay(s) === key), d)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The working days that can hold appointments, plus today when something is still booked for it. */
export function WeekBoard({ booked, now, onSelect }: { booked: MeetingRequest[]; now: number; onSelect: (s: Selection) => void }) {
  const offered = nextSlots(now), at = new Map(booked.map((r) => [r.slot!, r]));
  const all = [...new Set([...booked.map((r) => dayKey(r.slot!)), ...offered.map(dayKey)])].sort((x, y) => x - y);
  /* Three days, or four when the fourth holds an appointment: a booking never drops off the board. */
  const days = all.filter((d, i) => i < 3 || booked.some((r) => dayKey(r.slot!) >= d));
  const slots = [...new Set([...offered, ...at.keys()])].filter((s) => days.includes(dayKey(s)));
  return (
    <>
    <WeekGrid days={days} slots={slots} caption="المواعيد المحجوزة والأوقات المتاحة" cell={(s) => {
      const r = s === undefined ? undefined : at.get(s);
      if (r) return <a className="on-night absolute inset-1 grid place-items-center rounded-xl bg-night-2 px-1 leading-snug font-semibold break-words text-paper no-underline hover:underline hover:underline-offset-4" {...openLink({ kind: "r", id: r.id }, onSelect)}>{r.childName}</a>;
      return s === undefined ? <><span aria-hidden className="text-ink-2">–</span><span className="sr-only">غير متاح</span></> : <><span aria-hidden className="mx-auto block size-2 rounded-full bg-leaf/70" /><span className="sr-only">متاح</span></>;
    }} />
    <p aria-hidden className="mt-2 flex items-center gap-2 border-t border-rule pt-3 text-[0.875rem] text-ink-2"><span className="size-2 rounded-full bg-leaf/70" />وقت متاح</p>
    </>
  );
}
