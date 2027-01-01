"use client";
import { useMemo, useSyncExternalStore } from "react";
import * as svc from "@/lib/domain/service";
import type { Actor, Analysis, DemoFlags, MeetingRequest, Message, ParentId, Result, RiskAlert, State } from "@/lib/domain/types";
import { askAnalysis, connection, send, views } from "./remote";

/** Both are off until the team's parts are ready (README.md): "server" takes the data from /api, or the reply help from /api/analyse. */
const DATA = process.env.NEXT_PUBLIC_DATA === "server", AI = process.env.NEXT_PUBLIC_AI === "server";

/** Fictional demo data only, kept in this tab. It stands in for the server until that is ready. */
const KEY = "wasat-demo-v1";
const LATENCY = 350;
const SERVER: State = svc.initialState(Date.UTC(2027, 0, 13, 9));
let state: State = SERVER;
let ready = false;
const listeners = new Set<() => void>();

function hydrate() {
  if (ready) return;
  ready = true;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (svc.isState(saved)) { state = saved; return; }
    sessionStorage.removeItem(KEY);
  } catch { /* unreadable: start again */ }
  state = svc.initialState(Date.now());
  /* Kept at once, so frames that open together start from the same data. */
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: memory only */ }
}
/** Frames in one tab share its storage: on /live, what one screen does shows in the others. Only the frames hear this, never another tab. */
if (typeof window !== "undefined") window.addEventListener("storage", (e) => {
  if (e.storageArea !== sessionStorage || e.key !== KEY || !e.newValue) return;
  try { const next: unknown = JSON.parse(e.newValue); if (!svc.isState(next)) return; ready = true; state = next; listeners.forEach((l) => l()); } catch { /* unreadable: keep what is here */ }
});
/** Removes everything this tab has kept: demo data, the picture code and unsent replies. */
export function forgetAll() {
  try { Object.keys(sessionStorage).filter((k) => k.startsWith("wasat-")).forEach((k) => sessionStorage.removeItem(k)); } catch { /* nothing was kept */ }
}
function commit(next: State) {
  if (next === state) return;
  state = next;
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: memory only */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  const first = !ready; hydrate(); listeners.add(l);
  if (first) queueMicrotask(() => listeners.forEach((x) => x()));
  return () => { listeners.delete(l); };
};
const snapshot = () => state;
const serverSnapshot = () => SERVER;
/** True once the data on the screen is this tab's own, not the empty start. */
export const useLoaded = () => useSyncExternalStore(subscribe, () => ready, () => false);
const useState_ = () => useSyncExternalStore(subscribe, snapshot, serverSnapshot);

async function call<T>(run: (s: State) => { state: State; result: Result<T> }, latency = LATENCY): Promise<Result<T>> {
  hydrate();
  await new Promise((r) => setTimeout(r, latency));
  if (state.flags.offline) return { ok: false, error: "offline" };
  const out = run(state);
  commit(out.state);
  return out.result;
}

const child: Actor = { role: "child" }, counsellor: Actor = { role: "counsellor" };
const local = {
  child: {
    sendMessage: (to: ParentId, text: string, kind?: "time") => call((s) => svc.sendMessage(s, child, { to, text, ...(kind ? { kind } : {}) }, Date.now())),
    cancelTime: (id: string) => call((s) => svc.cancelTime(s, child, id, Date.now())),
    requestMeeting: (note: string) => call((s) => svc.requestMeeting(s, child, { note }, Date.now())),
    cancelRequest: (id: string) => call((s) => svc.cancelRequest(s, child, id)),
  },
  parent: (parent: ParentId) => {
    const a: Actor = { role: "parent", parent };
    return {
      markRead: (id: string) => call((s) => svc.markRead(s, a, id, Date.now()), 0),
      analyse: (text: string): Promise<Result<Analysis>> => (AI && !state.flags.aiDown && !state.flags.offline ? askAnalysis(text) : call((s) => svc.analyseReply(s, a, text), 900)),
      sendReply: (id: string, text: string) => call((s) => svc.sendReply(s, a, { id, text }, Date.now())),
      planTime: (id: string, slot: number) => call((s) => svc.planTime(s, a, { id, slot }, Date.now())),
    };
  },
  counsellor: {
    updateRequest: (id: string, act: svc.RequestAction) => call((s) => svc.updateRequest(s, counsellor, id, act, Date.now())),
    closeAlert: (id: string, reason: string) => call((s) => svc.closeAlert(s, counsellor, id, reason, Date.now())),
  },
};
const remote: typeof local = {
  child: {
    sendMessage: (to, text, kind) => send<Message>("child", { type: "sendMessage", to, text, ...(kind ? { kind } : {}) }),
    cancelTime: (id) => send<Message>("child", { type: "cancelTime", id }),
    requestMeeting: (note) => send<{ request: MeetingRequest; risk: boolean }>("child", { type: "requestMeeting", note }),
    cancelRequest: (id) => send<MeetingRequest>("child", { type: "cancelRequest", id }),
  },
  parent: (p) => ({
    markRead: (id) => send<Message>(p, { type: "markRead", id }),
    analyse: (text) => local.parent(p).analyse(text),
    sendReply: (id, text) => send<Message>(p, { type: "sendReply", id, text }),
    planTime: (id, slot) => send<Message>(p, { type: "planTime", id, slot }),
  }),
  counsellor: {
    updateRequest: (id, act) => send<MeetingRequest>("counsellor", { type: "updateRequest", id, act }),
    closeAlert: (id, reason) => send<RiskAlert>("counsellor", { type: "closeAlert", id, reason }),
  },
};
export const api = {
  ...(DATA ? remote : local),
  demo: {
    setFlags: (f: Partial<DemoFlags>) => { hydrate(); commit({ ...state, flags: { ...state.flags, ...f } }); },
    /** Starts the page again, because the child's words and feelings live only in memory and must go too. */
    reset: () => { forgetAll(); window.history.replaceState(null, "", window.location.pathname); window.location.reload(); },
  },
};

const useView = <K extends keyof typeof views>(k: K) => useSyncExternalStore(views[k].subscribe, views[k].get as () => ReturnType<(typeof views)[K]["get"]>, views[k].empty as () => ReturnType<(typeof views)[K]["get"]>);
const demo = {
  child: () => { const s = useState_(); return useMemo(() => svc.childView(s), [s]); },
  parent: (p: ParentId) => { const s = useState_(); return useMemo(() => svc.parentView(s, p), [s, p]); },
  counsellor: () => { const s = useState_(); return useMemo(() => svc.counsellorView(s), [s]); },
  flags: () => useState_().flags,
};
/* DATA is fixed when the site is built, so a screen always calls the same hooks. */
export const useChild: () => svc.ChildView = DATA ? () => useView("child") : demo.child;
export const useParent: (p: ParentId) => svc.ParentView = DATA ? (p) => useView(p) : demo.parent;
export const useCounsellor: () => svc.CounsellorView = DATA ? () => useView("counsellor") : demo.counsellor;
export const useDemoFlags: () => DemoFlags = DATA ? () => { const flags = demo.flags(), lost = useSyncExternalStore(connection.subscribe, connection.get, () => false); return useMemo(() => ({ ...flags, offline: flags.offline || lost }), [flags, lost]); } : demo.flags;
