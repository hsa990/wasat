import type { Actor, Analysis, MeetingRequest, Message, ParentId, Result, RiskAlert, State } from "./types";
import { suspectsRisk } from "./risk";
import { analyse, stripNames } from "./analyse";

export const CHILD_NAME = "ليان";
export const TEXT_MAX = 400;
export const ACTIVE_REQUEST: MeetingRequest["status"][] = ["new", "in_review", "scheduled"];

export function initialState(now: number): State {
  const h = 3_600_000;
  return {
    seq: 10, flags: { aiDown: false, offline: false }, messages: [], alerts: [],
    requests: [
      { id: "r1", childName: "سلمان", note: "أبغى أتكلم مع أحد عن المدرسة والبيتين.", status: "in_review", createdAt: now - 26 * h },
      { id: "r2", childName: "جود", note: "", status: "scheduled", createdAt: now - 50 * h, slot: nextSlots(now)[1] },
      { id: "r3", childName: "تركي", note: "شكراً على آخر مرة.", status: "met", createdAt: now - 98 * h, slot: now - 20 * h },
    ],
  };
}

/** Is this really a saved State? Anything else would break every screen that reads it. */
export function isState(v: unknown): v is State {
  const s = v as Partial<State> | null;
  const list = (x: unknown) => Array.isArray(x) && x.every((i) => typeof i?.id === "string");
  return typeof s === "object" && s !== null && list(s.messages) && list(s.requests) && list(s.alerts)
    && typeof s.flags === "object" && s.flags !== null && Number.isFinite(s.seq);
}

/** Six upcoming appointment times: 16:00 and 17:30 on the next working days (Sunday to Thursday). */
export function nextSlots(now: number): number[] {
  const out: number[] = [];
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  while (out.length < 6) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 5 || d.getDay() === 6) continue;
    for (const [hh, mm] of [[16, 0], [17, 30]] as const) { const s = new Date(d); s.setHours(hh, mm); out.push(s.getTime()); }
  }
  return out;
}

/** Times a parent can offer: 17:00 and 20:00 on the next four days. */
export function togetherSlots(now: number): number[] {
  return [1, 2, 3, 4].flatMap((n) => [17, 20].map((hh) => { const d = new Date(now); d.setDate(d.getDate() + n); return d.setHours(hh, 0, 0, 0); }));
}
/** A request for time that still stands. There is one at a time for each parent. */
export const openTime = (list: Message[], to: ParentId, now: number) =>
  list.find((m) => m.kind === "time" && m.to === to && (m.status === "sent" || m.status === "read" || (m.status === "planned" && m.slot! > now)));

const ok = <T,>(state: State, value: T) => ({ state, result: { ok: true, value } as Result<T> });
const fail = <T,>(state: State, error: Extract<Result<T>, { ok: false }>["error"]) => ({ state, result: { ok: false, error } as Result<T> });
type Out<T> = { state: State; result: Result<T> };

const validText = (t: string) => t.trim().length > 0 && t.trim().length <= TEXT_MAX;
const replace = <T extends { id: string }>(list: T[], next: T) => list.map((x) => (x.id === next.id ? next : x));

/* ---------- What each role may see. Screens only ever receive these views. ---------- */
export interface ChildView { messages: Message[]; requests: MeetingRequest[] }
export interface ParentView { messages: Message[] }
export interface CounsellorView { requests: MeetingRequest[]; alerts: RiskAlert[] }
export const childView = (s: State): ChildView => ({ messages: s.messages, requests: s.requests.filter((r) => r.childName === CHILD_NAME).map(({ followUp: _private, ...r }) => r) });
export const parentView = (s: State, p: ParentId): ParentView => ({
  messages: s.messages.filter((m) => m.to === p && (m.status === "sent" || m.status === "read" || m.status === "replied" || (m.kind === "time" && (m.status === "planned" || m.status === "cancelled")))),
});
export const counsellorView = (s: State): CounsellorView => ({ requests: s.requests, alerts: s.alerts });

/* ---------- Child ---------- */
/** Called only from the review screen, after the child presses send. */
export function sendMessage(s: State, a: Actor, input: { to: ParentId; text: string; kind?: "time" }, now: number): Out<Message> {
  if (a.role !== "child") return fail(s, "forbidden");
  if (!validText(input.text)) return fail(s, "invalid_input");
  if (input.kind && openTime(s.messages, input.to, now)) return fail(s, "active_request");
  const id = `m${s.seq}`, text = input.text.trim(), risky = suspectsRisk(text);
  const m: Message = { id, to: input.to, text, createdAt: now, status: risky ? "held" : "sent", ...(input.kind ? { kind: input.kind } : {}), ...(risky ? {} : { sentAt: now }) };
  const alerts = risky ? [{ id: `a${s.seq}`, childName: CHILD_NAME, text, source: "message", sourceId: id, createdAt: now, status: "open" } as RiskAlert, ...s.alerts] : s.alerts;
  return ok({ ...s, seq: s.seq + 1, messages: [m, ...s.messages], alerts }, m);
}
/** The child may call off a request for time, also after it has a time. The parent is told, and asked not to question it. */
export function cancelTime(s: State, a: Actor, id: string, now: number): Out<Message> {
  if (a.role !== "child") return fail(s, "forbidden");
  const m = s.messages.find((x) => x.id === id && x.kind === "time");
  if (!m) return fail(s, "not_found");
  if (openTime([m], m.to, now) !== m) return fail(s, "invalid_state");
  const next: Message = { ...m, status: "cancelled" };
  return ok({ ...s, messages: replace(s.messages, next) }, next);
}
/** The request always reaches the counsellor. A worrying note also raises an alert. */
export function requestMeeting(s: State, a: Actor, input: { note: string }, now: number): Out<{ request: MeetingRequest; risk: boolean }> {
  if (a.role !== "child") return fail(s, "forbidden");
  const note = input.note.trim();
  if (note.length > TEXT_MAX) return fail(s, "invalid_input");
  if (s.requests.some((r) => r.childName === CHILD_NAME && ACTIVE_REQUEST.includes(r.status))) return fail(s, "active_request");
  const request: MeetingRequest = { id: `r${s.seq}`, childName: CHILD_NAME, note, status: "new", createdAt: now };
  const risk = suspectsRisk(note);
  const alerts = risk ? [{ id: `a${s.seq}`, childName: CHILD_NAME, text: note, source: "request", sourceId: request.id, createdAt: now, status: "open" } as RiskAlert, ...s.alerts] : s.alerts;
  return ok({ ...s, seq: s.seq + 1, requests: [request, ...s.requests], alerts }, { request, risk });
}
export function cancelRequest(s: State, a: Actor, id: string): Out<MeetingRequest> {
  if (a.role !== "child") return fail(s, "forbidden");
  const r = s.requests.find((x) => x.id === id && x.childName === CHILD_NAME);
  if (!r) return fail(s, "not_found");
  if (!ACTIVE_REQUEST.includes(r.status)) return fail(s, "invalid_state");
  const next: MeetingRequest = { ...r, status: "cancelled" };
  return ok({ ...s, requests: replace(s.requests, next) }, next);
}

/* ---------- Parent ---------- */
function ownMessage(s: State, a: Actor, id: string) {
  return a.role === "parent" ? parentView(s, a.parent).messages.find((m) => m.id === id) : undefined;
}
export function markRead(s: State, a: Actor, id: string, now: number): Out<Message> {
  if (a.role !== "parent") return fail(s, "forbidden");
  const m = ownMessage(s, a, id);
  if (!m) return fail(s, "not_found");
  if (m.status !== "sent") return ok(s, m);
  const next: Message = { ...m, status: "read", readAt: now };
  return ok({ ...s, messages: replace(s.messages, next) }, next);
}
export function analyseReply(s: State, a: Actor, text: string): Out<Analysis> {
  if (a.role !== "parent") return fail(s, "forbidden");
  if (!validText(text)) return fail(s, "invalid_input");
  if (s.flags.aiDown) return fail(s, "ai_unavailable");
  return ok(s, analyse(stripNames(text, [CHILD_NAME])));
}
export function sendReply(s: State, a: Actor, input: { id: string; text: string }, now: number): Out<Message> {
  if (a.role !== "parent") return fail(s, "forbidden");
  const m = ownMessage(s, a, input.id);
  if (!m) return fail(s, "not_found");
  if (m.status === "replied" || m.kind === "time") return fail(s, "invalid_state");
  if (!validText(input.text)) return fail(s, "invalid_input");
  const next: Message = { ...m, status: "replied", readAt: m.readAt ?? now, reply: { text: input.text.trim(), at: now } };
  return ok({ ...s, messages: replace(s.messages, next) }, next);
}

/** Sets the time the child asked for, or moves it. A time the child has already given to someone is refused without saying to whom. */
export function planTime(s: State, a: Actor, input: { id: string; slot: number }, now: number): Out<Message> {
  if (a.role !== "parent") return fail(s, "forbidden");
  const m = ownMessage(s, a, input.id);
  if (!m) return fail(s, "not_found");
  if (m.kind !== "time" || openTime([m], m.to, now) !== m) return fail(s, "invalid_state");
  const busy = s.messages.some((x) => x.id !== m.id && x.status === "planned" && x.slot === input.slot)
    || s.requests.some((r) => r.childName === CHILD_NAME && r.status === "scheduled" && r.slot === input.slot);
  if (!(input.slot > now) || busy) return fail(s, "invalid_input");
  const next: Message = { ...m, status: "planned", readAt: m.readAt ?? now, slot: input.slot };
  return ok({ ...s, messages: replace(s.messages, next) }, next);
}

/* ---------- Counsellor ---------- */
export type RequestAction =
  | { type: "review" } | { type: "schedule"; slot: number } | { type: "cancelAppointment" }
  | { type: "met" } | { type: "close"; followUp: string };
export function updateRequest(s: State, a: Actor, id: string, act: RequestAction, now: number): Out<MeetingRequest> {
  if (a.role !== "counsellor") return fail(s, "forbidden");
  const r = s.requests.find((x) => x.id === id);
  if (!r) return fail(s, "not_found");
  let next: MeetingRequest;
  switch (act.type) {
    case "review": if (r.status !== "new") return fail(s, "invalid_state"); next = { ...r, status: "in_review" }; break;
    case "schedule":
      if (r.status !== "new" && r.status !== "in_review") return fail(s, "invalid_state");
      if (act.slot <= now || s.requests.some((x) => x.status === "scheduled" && x.slot === act.slot)) return fail(s, "invalid_input");
      next = { ...r, status: "scheduled", slot: act.slot, appointmentWasCancelled: false }; break;
    case "cancelAppointment": if (r.status !== "scheduled") return fail(s, "invalid_state");
      next = { ...r, status: "in_review", slot: undefined, appointmentWasCancelled: true }; break;
    case "met": if (r.status !== "scheduled") return fail(s, "invalid_state"); next = { ...r, status: "met" }; break;
    case "close": if (r.status !== "met") return fail(s, "invalid_state");
      next = { ...r, status: "closed", followUp: act.followUp.trim() }; break;
  }
  return ok({ ...s, requests: replace(s.requests, next) }, next);
}
export function closeAlert(s: State, a: Actor, id: string, reason: string, now: number): Out<RiskAlert> {
  if (a.role !== "counsellor") return fail(s, "forbidden");
  const al = s.alerts.find((x) => x.id === id);
  if (!al) return fail(s, "not_found");
  if (al.status === "closed") return fail(s, "invalid_state");
  if (!reason.trim()) return fail(s, "invalid_input");
  const next: RiskAlert = { ...al, status: "closed", reason: reason.trim(), closedAt: now };
  /* The child may know that their words were read. The reason stays with the counsellor. */
  const messages = al.source === "message" ? s.messages.map((m) => (m.id === al.sourceId ? { ...m, reviewedAt: now } : m)) : s.messages;
  return ok({ ...s, messages, alerts: replace(s.alerts, next) }, next);
}
