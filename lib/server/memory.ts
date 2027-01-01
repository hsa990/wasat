import type { Action, Answer } from "@/lib/contract";
import * as svc from "@/lib/domain/service";
import type { Actor, State } from "@/lib/domain/types";
import type { Backend } from "./backend";

const kept = globalThis as typeof globalThis & { __wasat?: State };
const now = () => Date.now();
function act(s: State, a: Actor, x: Action): { state: State; result: Answer } {
  switch (x.type) {
    case "sendMessage": return svc.sendMessage(s, a, x, now());
    case "cancelTime": return svc.cancelTime(s, a, x.id, now());
    case "requestMeeting": return svc.requestMeeting(s, a, x, now());
    case "cancelRequest": return svc.cancelRequest(s, a, x.id);
    case "markRead": return svc.markRead(s, a, x.id, now());
    case "sendReply": return svc.sendReply(s, a, x, now());
    case "planTime": return svc.planTime(s, a, x, now());
    case "updateRequest": return svc.updateRequest(s, a, x.id, x.act, now());
    case "closeAlert": return svc.closeAlert(s, a, x.id, x.reason, now());
  }
}
export const memory: Backend = {
  async view(a) {
    const s = (kept.__wasat ??= svc.initialState(now()));
    return a.role === "child" ? svc.childView(s) : a.role === "parent" ? svc.parentView(s, a.parent) : svc.counsellorView(s);
  },
  async run(a, x) { const out = act((kept.__wasat ??= svc.initialState(now())), a, x); kept.__wasat = out.state; return out.result; },
};
