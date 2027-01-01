import { FEELINGS } from "@/lib/feelings";
import type { FeelingId, Message, MeetingRequest, ParentId } from "@/lib/domain/types";
import { formatDateTime } from "@/components/ui";
import type { Choice } from "./flow";

export const PARENT: Record<ParentId, { name: string; to: string; read: string; replied: string }> = {
  mum: { name: "ماما", to: "لماما", read: "قرأتها ماما", replied: "ردّت عليك ماما" },
  dad: { name: "بابا", to: "لبابا", read: "قرأها بابا", replied: "ردّ عليك بابا" },
};

/** The size of a moment in the journey. A little under the shared one, so «وصلت رسالتك لماما.» stays on one line. */
export const MOMENT = "text-[clamp(2rem,1.5rem+2vw,2.5rem)] leading-[1.3]";

export const STORY: { title: string; text: string }[] = [
  { title: "يوم سارة مع بابا", text: "راحت سارة مع بابا للحديقة. لعبوا وضحكوا، وأكلوا آيس كريم بالفراولة. كان يوم حلو مرة." },
  { title: "في الطريق لبيت ماما", text: "في آخر اليوم رجعت سارة لبيت ماما. كانت تتذكر الحديقة وتبتسم." },
  { title: "عند باب ماما", text: "ماما استقبلتها بحضن كبير، وريحة العشا حلوة. وسارة تفكر: «أكلّم ماما عن يومي؟»" },
  { title: "وش تسوي سارة؟", text: "هي فرحانة، وقلبها مشغول شوي. وما فيه جواب صح ولا جواب غلط." },
];
export const CHOICES: { id: Choice; label: string }[] = [
  { id: "mum", label: "تكلّم ماما" },
  { id: "self", label: "تخليه لنفسها" },
  { id: "other", label: "تكلّم أحد ثاني ترتاح له" },
];
export const ENDINGS: Record<Choice, { title: string; text: string }> = {
  mum: { title: "سارة كلّمت ماما", text: "قالت لها عن الحديقة والآيس كريم. ماما سمعتها وابتسمت، وسارة حسّت إن قلبها ارتاح." },
  self: { title: "سارة خلّت يومها لنفسها", text: "تذكرت الحديقة والآيس كريم قبل النوم. غمّضت عيونها وابتسمت، وسارة حسّت إن قلبها ارتاح." },
  other: { title: "سارة كلّمت جدتها", text: "قالت لها عن الحديقة والآيس كريم. جدتها سمعتها وابتسمت، وسارة حسّت إن قلبها ارتاح." },
};

/** Whole wishes, so one press is enough. */
export const WISHES = ["أبغى نطلع سوا", "أبغى نلعب سوا", "أبغى نتكلم شوي"];
export const STARTERS = ["أبغى أقول لك ", "فرحت لما ", "أشتاق لك لما ", "أتضايق لما ", "أحتاج منك "];

export const digits = (n: number) => n.toLocaleString("ar-SA-u-nu-latn", { useGrouping: false });

const names = (ids: readonly FeelingId[]) => ids.map((id) => FEELINGS.find((f) => f.id === id)!.label);
export const joinFeelings = (ids: readonly FeelingId[]) => names(ids).join(" و");
export function feelingsLine(ids: readonly FeelingId[]): string {
  if (ids.length === 0) return "تقدر تختار شعور واحد أو أكثر.";
  if (ids.length === 1) return `${joinFeelings(ids)}. شعورك مهم.`;
  if (ids.length > 4) return `${digits(ids.length)} مشاعر مع بعض. عادي تحس بأكثر من شعور.`;
  return `${joinFeelings(ids)} مع بعض. عادي تحس بأكثر من شعور.`;
}

const WISHED: Record<ParentId, { seen: string; planned: string }> = { mum: { seen: "شافت ماما طلبك", planned: "ماما اختارت الوقت" }, dad: { seen: "شاف بابا طلبك", planned: "بابا اختار الوقت" } };
export function messageStatus(m: Message): string {
  if (m.kind === "time" && m.status === "sent") return `وصل طلبك ${PARENT[m.to].to}`;
  if (m.kind === "time" && m.status === "read") return WISHED[m.to].seen;
  if (m.kind === "time" && m.status === "cancelled") return "ألغيت الطلب";
  switch (m.status) {
    case "sent": return `وصلت ${PARENT[m.to].to}`;
    case "read": return PARENT[m.to].read;
    case "replied": return PARENT[m.to].replied;
    case "planned": return WISHED[m.to].planned;
    case "held": case "in_review": return m.reviewedAt ? "قرأ المرشد كلامك" : "وصلت للمرشد عشان يساعدك";
    case "cancelled": return "ألغيتها، وما وصلت لأحد";
  }
}

export function requestStatus(r: MeetingRequest): { short: string; title: string; text: string } {
  switch (r.status) {
    case "new": return { short: "وصل للمرشد", title: "وصل طلبك للمرشد", text: "بيقرأه المرشد ويختار لك موعد، وتشوف الموعد هنا." };
    case "in_review": return r.appointmentWasCancelled
      ? { short: "المرشد يختار موعد ثاني", title: "تغيّر الموعد", text: "الموعد الأول انلغى. طلبك باقي، والمرشد بيختار لك موعد ثاني." }
      : { short: "المرشد يشوف طلبك", title: "المرشد يشوف طلبك", text: "بيختار لك موعد، وتشوفه هنا." };
    case "scheduled": return { short: r.slot ? formatDateTime(r.slot) : "عندك موعد", title: "عندك موعد مع المرشد", text: "المرشد بيسمعك، وتقدر تقول اللي يريحك." };
    case "met": return { short: "تم اللقاء", title: "تم اللقاء", text: "شكراً إنك تكلمت. تقدر تطلب لقاء ثاني في أي وقت." };
    case "closed": return { short: "اكتمل الطلب", title: "اكتمل طلبك", text: "تقدر تطلب لقاء ثاني في أي وقت." };
    case "cancelled": return { short: "ألغيت الطلب", title: "ألغيت طلب اللقاء", text: "ولا يهمك. تقدر تطلب لقاء ثاني في أي وقت." };
  }
}