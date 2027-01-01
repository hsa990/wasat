import type { MeetingRequest, RequestStatus, RiskAlert } from "@/lib/domain/types";

export const STATUS: Record<RequestStatus, string> = {
  new: "جديد", in_review: "قيد المراجعة", scheduled: "موعد محدد", met: "تم اللقاء", closed: "مغلق", cancelled: "ألغاه الطفل",
};
export const PATH: RequestStatus[] = ["new", "in_review", "scheduled", "met", "closed"];

export const PRIVATE_NOTE = "إجابات القصة والمشاعر خاصة بالطفل، وما تطلع هنا.";

export const HELPLINES = [
  { number: "116111", name: "مساندة الطفل", hours: "من 7 الصباح إلى 11 الليل" },
  { number: "1919", name: "بلاغات العنف الأسري", hours: "24 ساعة" },
  { number: "911", name: "الطوارئ", hours: "24 ساعة" },
];

export const isDone = (r: MeetingRequest) => r.status === "closed" || r.status === "cancelled";

/** What needs the counsellor soonest comes first; inside a status, the longest wait (or the nearest appointment). */
export function byUrgency(a: MeetingRequest, b: MeetingRequest) {
  const d = PATH.indexOf(a.status) - PATH.indexOf(b.status);
  return d || (a.slot ?? a.createdAt) - (b.slot ?? b.createdAt);
}

export function alertCount(n: number) {
  if (n === 1) return "تنبيه واحد يحتاجك";
  if (n === 2) return "تنبيهين يحتاجونك";
  return `${n} ${n <= 10 ? "تنبيهات" : "تنبيه"} تحتاجك`;
}

export const alertOrigin = (a: RiskAlert) => (a.source === "message" ? "من رسالة موقوفة" : "من ملاحظة طلب لقاء");

const relative = new Intl.RelativeTimeFormat("ar-SA-u-nu-latn", { numeric: "auto" });
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export function ago(t: number, now: number) {
  const minutes = Math.floor((now - t) / 60_000);
  if (minutes < 1) return "الحين";
  if (minutes < 60) return relative.format(-minutes, "minute");
  const days = Math.round((midnight(now) - midnight(t)) / 86_400_000);
  return days < 1 ? relative.format(-Math.floor(minutes / 60), "hour") : relative.format(-days, "day");
}

const day = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long" });
export const formatDay = (t: number) => day.format(t);
export const dayKey = midnight;
const weekday = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long" }), date = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long" });
export const dayName = (t: number) => weekday.format(t);
export const dayMonth = (t: number) => date.format(t);
