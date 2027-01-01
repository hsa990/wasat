import { describe, expect, it } from "vitest";
import * as s from "@/lib/domain/service";
import { analyse } from "@/lib/domain/analyse";
import type { Actor, State } from "@/lib/domain/types";
const NOW = new Date(2027, 0, 13, 12).getTime();
const child: Actor = { role: "child" }, mum: Actor = { role: "parent", parent: "mum" }, dad: Actor = { role: "parent", parent: "dad" }, c: Actor = { role: "counsellor" };
const base = () => s.initialState(NOW);
const val = <T,>(o: { state: State; result: { ok: true; value: T } | { ok: false; error: string } }) => { if (!o.result.ok) throw new Error(o.result.error); return { state: o.state, value: o.result.value }; };
const err = (o: { result: { ok: boolean; error?: string } }) => (o.result.ok ? null : o.result.error);
describe("messages", () => {
  it("reaches only the chosen parent", () => {
    const { state } = val(s.sendMessage(base(), child, { to: "mum", text: "كان يومي حلو" }, NOW));
    expect(s.parentView(state, "mum").messages).toHaveLength(1);
    expect(s.parentView(state, "dad").messages).toHaveLength(0);
  });
  it("lets no parent read, reply to or detect the other's message", () => {
    const { state, value } = val(s.sendMessage(base(), child, { to: "mum", text: "كان يومي حلو" }, NOW));
    expect(err(s.markRead(state, dad, value.id, NOW))).toBe("not_found");
    expect(err(s.sendReply(state, dad, { id: value.id, text: "هلا" }, NOW))).toBe("not_found");
    expect(err(s.markRead(state, dad, "missing", NOW))).toBe("not_found");
  });
  it("holds risky text, alerts the counsellor and hides it from both parents", () => {
    for (const text of ["بابا يضربني", "أبي أموت", "أنا خايفة منه", "يُهدّدني كل يوم"]) {
      const { state, value } = val(s.sendMessage(base(), child, { to: "dad", text }, NOW));
      expect(value.status).toBe("held");
      expect(s.counsellorView(state).alerts[0]?.text).toBe(text);
      expect(s.parentView(state, "dad").messages).toHaveLength(0);
      expect(s.parentView(state, "mum").messages).toHaveLength(0);
    }
  });
  it("goes sent, read, replied once", () => {
    const a = val(s.sendMessage(base(), child, { to: "mum", text: "اشتقت لك" }, NOW));
    const b = val(s.markRead(a.state, mum, a.value.id, NOW)); expect(b.value.status).toBe("read");
    const r = val(s.sendReply(b.state, mum, { id: a.value.id, text: "وأنا أكثر" }, NOW)); expect(r.value.status).toBe("replied");
    expect(err(s.sendReply(r.state, mum, { id: a.value.id, text: "ثاني" }, NOW))).toBe("invalid_state");
  });
  it("rejects blank or oversized text and wrong roles", () => {
    expect(err(s.sendMessage(base(), child, { to: "mum", text: "  " }, NOW))).toBe("invalid_input");
    expect(err(s.sendMessage(base(), child, { to: "mum", text: "ا".repeat(401) }, NOW))).toBe("invalid_input");
    expect(err(s.sendMessage(base(), mum, { to: "dad", text: "x" }, NOW))).toBe("forbidden");
  });
});
describe("time together", () => {
  const ask = (st: State, to: "mum" | "dad" = "dad", text = "أبغى نطلع سوا") => val(s.sendMessage(st, child, { to, text, kind: "time" }, NOW));
  const [first, second] = s.togetherSlots(NOW) as [number, number];
  it("goes from a wish to a time, which the parent can move", () => {
    const a = ask(base()), b = val(s.planTime(a.state, dad, { id: a.value.id, slot: first }, NOW));
    expect(b.value).toMatchObject({ status: "planned", slot: first });
    expect(val(s.planTime(b.state, dad, { id: a.value.id, slot: second }, NOW)).value.slot).toBe(second);
    expect(s.childView(b.state).messages[0]?.slot).toBe(first);
  });
  it("is seen by the chosen parent only, before and after it has a time", () => {
    const a = ask(base()), b = val(s.planTime(a.state, dad, { id: a.value.id, slot: first }, NOW)), x = val(s.cancelTime(b.state, child, a.value.id, NOW));
    for (const st of [a.state, b.state, x.state]) { expect(s.parentView(st, "mum").messages).toHaveLength(0); expect(s.parentView(st, "dad").messages).toHaveLength(1); expect(JSON.stringify(s.counsellorView(st))).not.toContain(a.value.text); }
    expect(err(s.planTime(a.state, mum, { id: a.value.id, slot: first }, NOW))).toBe("not_found");
    expect(err(s.planTime(a.state, child, { id: a.value.id, slot: first }, NOW))).toBe("forbidden");
  });
  it("never puts the child in two places at once, nor in the past", () => {
    const a = ask(base(), "dad"), b = val(s.planTime(a.state, dad, { id: a.value.id, slot: first }, NOW)), m = ask(b.state, "mum");
    expect(err(s.planTime(m.state, mum, { id: m.value.id, slot: first }, NOW))).toBe("invalid_input");
    expect(err(s.planTime(m.state, mum, { id: m.value.id, slot: NOW - 1 }, NOW))).toBe("invalid_input");
    expect(err(s.planTime(m.state, mum, { id: m.value.id, slot: second }, NOW))).toBeNull();
  });
  it("keeps one open request for each parent, and the child can call it off", () => {
    const a = ask(base());
    expect(err(s.sendMessage(a.state, child, { to: "dad", text: "ثاني", kind: "time" }, NOW))).toBe("active_request");
    expect(err(s.sendMessage(a.state, child, { to: "mum", text: "أبغى نلعب سوا", kind: "time" }, NOW))).toBeNull();
    const x = val(s.cancelTime(a.state, child, a.value.id, NOW));
    expect(err(s.planTime(x.state, dad, { id: a.value.id, slot: first }, NOW))).toBe("invalid_state");
    expect(err(s.cancelTime(x.state, child, a.value.id, NOW))).toBe("invalid_state");
    expect(ask(x.state).value.status).toBe("sent");
  });
  it("can be asked again once the time has passed, and is answered with a time, not words", () => {
    const a = ask(base()), b = val(s.planTime(a.state, dad, { id: a.value.id, slot: first }, NOW)), later = first + 1;
    expect(err(s.sendMessage(b.state, child, { to: "dad", text: "مرة ثانية", kind: "time" }, later))).toBeNull();
    expect(err(s.cancelTime(b.state, child, a.value.id, later))).toBe("invalid_state");
    expect(err(s.sendReply(a.state, dad, { id: a.value.id, text: "لا" }, NOW))).toBe("invalid_state");
  });
  it("holds a worrying wish like any other message", () => {
    const a = ask(base(), "dad", "ساعدوني بابا يضربني");
    expect(a.value.status).toBe("held"); expect(s.parentView(a.state, "dad").messages).toHaveLength(0); expect(s.counsellorView(a.state).alerts).toHaveLength(1);
  });
});
describe("meeting requests", () => {
  it("allows one active request and reopening after cancel", () => {
    const a = val(s.requestMeeting(base(), child, { note: "" }, NOW));
    expect(err(s.requestMeeting(a.state, child, { note: "" }, NOW))).toBe("active_request");
    const b = val(s.cancelRequest(a.state, child, a.value.request.id));
    expect(s.requestMeeting(b.state, child, { note: "" }, NOW).result.ok).toBe(true);
  });
  it("runs the full life cycle, and a cancelled appointment is not lost", () => {
    const a = val(s.requestMeeting(base(), child, { note: "" }, NOW)); const id = a.value.request.id; const slots = s.nextSlots(NOW);
    let st = val(s.updateRequest(a.state, c, id, { type: "review" }, NOW)).state;
    st = val(s.updateRequest(st, c, id, { type: "schedule", slot: slots[0]! }, NOW)).state;
    const back = val(s.updateRequest(st, c, id, { type: "cancelAppointment" }, NOW));
    expect(back.value).toMatchObject({ status: "in_review", appointmentWasCancelled: true });
    st = val(s.updateRequest(back.state, c, id, { type: "schedule", slot: slots[0]! }, NOW)).state;
    st = val(s.updateRequest(st, c, id, { type: "met" }, NOW)).state;
    expect(val(s.updateRequest(st, c, id, { type: "close", followUp: "تم" }, NOW)).value.status).toBe("closed");
  });
  it("refuses a taken or past slot", () => {
    const st = base(); const taken = st.requests.find((r) => r.id === "r2")!.slot!;
    expect(err(s.updateRequest(st, c, "r1", { type: "schedule", slot: taken }, NOW))).toBe("invalid_input");
    expect(err(s.updateRequest(st, c, "r1", { type: "schedule", slot: NOW - 1 }, NOW))).toBe("invalid_input");
  });
  it("delivers a worrying note and also raises an alert", () => {
    const a = val(s.requestMeeting(base(), child, { note: "ساعدوني" }, NOW));
    expect(a.value.risk).toBe(true); expect(s.counsellorView(a.state).alerts).toHaveLength(1);
  });
});
describe("counsellor notes", () => {
  it("never reach the child", () => {
    const st = base(); st.requests.push({ id: "rx", childName: s.CHILD_NAME, note: "", status: "closed", createdAt: NOW, followUp: "private" });
    expect(JSON.stringify(s.childView(st))).not.toContain("private");
  });
});
describe("alerts and analysis", () => {
  it("only the counsellor closes an alert, with a reason", () => {
    const { state } = val(s.sendMessage(base(), child, { to: "dad", text: "ضربني" }, NOW)); const id = state.alerts[0]!.id;
    expect(err(s.closeAlert(state, mum, id, "x", NOW))).toBe("forbidden");
    expect(err(s.closeAlert(state, c, id, " ", NOW))).toBe("invalid_input");
    const done = val(s.closeAlert(state, c, id, "تواصلت مع الطفل", NOW));
    expect(done.value.status).toBe("closed");
    expect(s.childView(done.state).messages[0]!.reviewedAt).toBe(NOW);
    expect(JSON.stringify(s.childView(done.state))).not.toContain("تواصلت مع الطفل");
  });
  it("classifies the plan's example as blame and leaves warm wording alone", () => {
    expect(analyse("ليش ما قلت لي إن أبوك وداك الملاهي؟").category).toBe("blame");
    expect(analyse("قولي لأبوك يدفع").category).toBe("messenger");
    expect(analyse("أبوك ما يهتم فيك").category).toBe("badmouthing");
    expect(analyse("يفرحني إنك استمتعت").category).toBe("fine");
  });
  it("lets the parent reply when analysis is down", () => {
    const a = val(s.sendMessage({ ...base(), flags: { aiDown: true, offline: false } }, child, { to: "mum", text: "هلا" }, NOW));
    expect(err(s.analyseReply(a.state, mum, "هلا"))).toBe("ai_unavailable");
    expect(s.sendReply(a.state, mum, { id: a.value.id, text: "هلا حبيبتي" }, NOW).result.ok).toBe(true);
  });
});
