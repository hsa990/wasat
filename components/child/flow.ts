"use client";
import { useSyncExternalStore } from "react";
import type { ErrorCode, FeelingId, ParentId } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { scene } from "@/components/scene/bus";
import { canFly, clearFlights, letterToLantern } from "./flight";

/**
 * The child's journey as a small state machine tied to browser history.
 * History entries hold only a step name and a position. Words, feelings and choices stay in memory,
 * so they never reach the URL or any storage.
 */
export type Choice = "mum" | "self" | "other";
/** A letter, or a request for time together. Each keeps its own unsent words. */
export type Kind = "time" | undefined;
export type DraftKey = ParentId | `time-${ParentId}`;
export const draftKey = (to: ParentId, kind?: Kind): DraftKey => (kind ? `time-${to}` : to);
export type Entry =
  | { s: "threshold" } | { s: "code" } | { s: "story"; beat: number } | { s: "ending" } | { s: "feelings" }
  | { s: "support" } | { s: "time" } | { s: "write"; to: ParentId; kind?: Kind } | { s: "review"; to: ParentId; kind?: Kind } | { s: "sent"; id: string }
  | { s: "held"; from: "message" | "request" } | { s: "note" } | { s: "request" } | { s: "inbox" }
  | { s: "thread"; id: string } | { s: "bye" }
  | { s: "gone" };

export interface Flow {
  ready: boolean;
  entry: Entry;
  /** Which way the last step went: 1 onward, -1 back. The next screen enters from that side. */
  dir: 1 | -1;
  hidden: boolean;
  code: string | null;
  picks: FeelingId[];
  choice: Choice | null;
  drafts: Record<DraftKey, string>;
  note: string;
  undo: { to: ParentId; kind?: Kind; text: string } | null;
  sending: boolean;
  sendError: ErrorCode | null;
  /** True after something was sent, until the lantern has landed. */
  flying: boolean;
  /** After "start again" on the hide screen, anything older than this stays out of sight. */
  since: number;
}

const START: Entry = { s: "threshold" };
const blank = { picks: [], choice: null, drafts: { mum: "", dad: "", "time-mum": "", "time-dad": "" }, note: "", undo: null, sendError: null, flying: false };
const SERVER: Flow = { ...blank, ready: false, entry: START, dir: 1, hidden: false, code: null, sending: false, since: 0 };


let state: Flow = SERVER;
const listeners = new Set<() => void>();
function set(patch: Partial<Flow>) { state = { ...state, ...patch }; listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useFlow(): Flow {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}

/* ---------- Privacy screen: two flags and the picture code, nothing else ---------- */
const KEY = "wasat-hide";
function remember() {
  try { sessionStorage.setItem(KEY, JSON.stringify({ hidden: state.hidden, code: state.code, restarted: state.since > 0 })); } catch { /* memory only */ }
}
function recall(): { hidden: boolean; code: string | null; restarted: boolean } {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return { hidden: v?.hidden === true, code: typeof v?.code === "string" ? v.code : null, restarted: v?.restarted === true };
  } catch { return { hidden: false, code: null, restarted: false }; }
}

/* ---------- History ---------- */
interface Mark { run: number; i: number; s: string; beat?: number }
let run = 0;
let i = 0;
let stack: Entry[] = [];
let moving = false;
let leavingHide = false;
let watchdog: ReturnType<typeof setTimeout> | undefined;

const readMark = (h: unknown): Mark | null => (h as { wasat?: Mark } | null)?.wasat ?? null;
/** Next.js may rewrite history state while hydrating, so the mark is read as soon as this module loads. */
let firstMark = typeof window === "undefined" ? null : readMark(window.history.state);

function writeMark(how: "pushState" | "replaceState", at: number, e: Entry | { s: "hidden" }) {
  const wasat: Mark = { run, i: at, s: e.s, ...(e.s === "story" ? { beat: e.beat } : {}) };
  window.history[how]({ ...window.history.state, wasat }, "");
}
function fromMark(m: Mark): Entry {
  if (m.s === "story") return { s: "story", beat: Math.min(3, Math.max(0, m.beat ?? 0)) };
  const plain = ["threshold", "code", "feelings", "support", "time", "note", "request", "inbox", "bye"];
  if (m.s === "ending") return { s: "ending" };
  return plain.includes(m.s) ? ({ s: m.s } as Entry) : { s: "gone" };
}
function alive(e: Entry): boolean {
  if (e.s === "gone") return false;
  if (e.s === "ending") return state.choice !== null;
  if (e.s === "review") return state.drafts[draftKey(e.to, e.kind)].trim().length > 0;
  return true;
}

function travel(delta: number, fallback: () => void) {
  moving = true;
  clearTimeout(watchdog);
  watchdog = setTimeout(() => { if (moving) { moving = false; fallback(); } }, 700);
  window.history.go(delta);
}
/** Applied together with the next screen, so the current one never flashes empty on its way out. */
let onArrival: Partial<Flow> = {};
function show(e: Entry, dir: Flow["dir"]) { const extra = onArrival; onArrival = {}; clearFlights(); set({ ...extra, entry: e, dir, sendError: null }); }

function onPop(ev: PopStateEvent) {
  const m = readMark(ev.state);
  if (!m) return;
  moving = false;
  clearTimeout(watchdog);
  if (state.hidden && !leavingHide) {
    if (m.s !== "hidden") window.history.go(i + 1 - m.i);
    return;
  }
  if (state.sending && m.i !== i) { window.history.go(i - m.i); return; }
  let e: Entry = m.s === "hidden" ? { s: "gone" } : m.run === run ? stack[m.i] ?? fromMark(m) : fromMark(m);
  if (!alive(e)) {
    if (m.i > 0) { window.history.go(-1); return; }
    e = START;
  }
  const dir = m.i < i ? -1 : 1;
  run = m.run; i = m.i; stack[i] = e;
  if (leavingHide) { leavingHide = false; state = { ...state, hidden: false }; remember(); }
  show(e, dir);
}

/** Starts or resumes the journey for this history entry. Returns the clean-up. */
export function boot(): () => void {
  const saved = recall();
  const m = readMark(window.history.state) ?? firstMark;
  firstMark = null;
  /* Only the fact of starting again is stored, so after a reload everything written before it stays out of sight. */
  state = { ...state, hidden: saved.hidden, code: saved.code, since: state.since || (saved.restarted ? Date.now() : 0) };
  let e: Entry = START;
  if (m && m.s === "hidden") {
    if (m.run !== run) { run = m.run; stack = []; }
    i = Math.max(0, m.i - 1);
    e = stack[i] ?? START;
    if (!saved.hidden) { stack[i] = e; writeMark("replaceState", i, e); }
    else writeMark("replaceState", i + 1, { s: "hidden" });
  } else {
    if (m) {
      const known = m.run === run ? stack[m.i] : undefined;
      if (m.run !== run) stack = [];
      run = m.run; i = m.i; e = known ?? fromMark(m);
      if (!alive(e)) e = START;
    } else { run = Date.now(); i = 0; stack = []; }
    stack[i] = e;
    writeMark("replaceState", i, e);
    if (saved.hidden) writeMark("pushState", i + 1, { s: "hidden" });
  }
  set({ ready: true, entry: e });
  window.addEventListener("popstate", onPop);
  return () => { window.removeEventListener("popstate", onPop); clearTimeout(watchdog); moving = false; clearFlights(); };
}

export function go(e: Entry) {
  if (moving || state.sending || state.hidden) return;
  stack = [...stack.slice(0, i + 1), e];
  i += 1;
  writeMark("pushState", i, e);
  show(e, 1);
}
function swap(e: Entry) { stack[i] = e; writeMark("replaceState", i, e); show(e, -1); }
export function back() {
  if (moving || state.sending || i === 0) return;
  travel(-1, () => swap({ s: "support" }));
}
/** Returns to the choices screen already in history, so Back from there still makes sense. */
export function toSupport() {
  if (moving || state.sending) return;
  const at = stack.slice(0, i).findLastIndex((e) => e?.s === "support");
  if (at < 0) go({ s: "support" });
  else travel(at - i, () => swap({ s: "support" }));
}
export const canGoBack = (e: Entry) => e.s !== "threshold" && i > 0;

/* ---------- The child's picks and words ---------- */
export const toggleFeeling = (id: FeelingId) =>
  set({ picks: state.picks.includes(id) ? state.picks.filter((x) => x !== id) : [...state.picks, id] });
export function choose(choice: Choice) { set({ choice }); go({ s: "ending" }); }
export const setDraft = (key: DraftKey, text: string) => set({ drafts: { ...state.drafts, [key]: text }, undo: null });
export const setNote = (note: string) => set({ note, sendError: null });
export function startWriting(to: ParentId, kind?: Kind) { set({ undo: null }); go({ s: "write", to, kind }); }
export const landed = () => { if (state.flying) set({ flying: false }); };

const retire = (to: ParentId, kind?: Kind) => { stack = stack.map((e) => (e && (e.s === "write" || e.s === "review") && e.to === to && e.kind === kind ? { s: "gone" } : e)); };

export function discard(to: ParentId, kind?: Kind) {
  if (moving || state.sending) return;
  const key = draftKey(to, kind), text = state.drafts[key];
  retire(to, kind);
  onArrival = { drafts: { ...state.drafts, [key]: "" }, undo: { to, kind, text } };
  toSupport();
}
export function restoreDraft() {
  const u = state.undo;
  if (!u || moving) return;
  set({ drafts: { ...state.drafts, [draftKey(u.to, u.kind)]: u.text }, undo: null });
  go({ s: "write", to: u.to, kind: u.kind });
}

/** Puts the outcome where the sendable screen was, so Back can never reach that screen again. */
function finish(e: Entry, patch: Partial<Flow>) {
  stack[i] = e;
  state = { ...state, ...patch, sending: false, sendError: null, undo: null, flying: e.s !== "held" && !state.hidden && canFly(), entry: e, dir: 1 };
  if (!state.hidden) writeMark("replaceState", i, e);
  set({});
}

/** `paper` is where the letter lies on screen, so an empty sheet can leave from there once it is really sent. */
export async function send(paper?: DOMRect) {
  const e = state.entry;
  if (e.s !== "review" || state.sending || moving) return;
  const key = draftKey(e.to, e.kind), text = state.drafts[key];
  if (!text.trim()) return;
  set({ sending: true, sendError: null });
  const r = await api.child.sendMessage(e.to, text, e.kind).catch(() => ({ ok: false as const, error: "offline" as const }));
  if (!r.ok) { set({ sending: false, sendError: r.error }); return; }
  retire(e.to, e.kind);
  finish(r.value.status === "held" ? { s: "held", from: "message" } : { s: "sent", id: r.value.id },
    { drafts: { ...state.drafts, [key]: "" } });
  if (paper && state.flying) letterToLantern(paper);
}
export async function askForMeeting() {
  if (state.entry.s !== "note" || state.sending || moving) return;
  set({ sending: true, sendError: null });
  const r = await api.child.requestMeeting(state.note).catch(() => ({ ok: false as const, error: "offline" as const }));
  if (!r.ok) { set({ sending: false, sendError: r.error }); return; }
  finish(r.value.risk ? { s: "held", from: "request" } : { s: "request" }, { note: "" });
}

/* ---------- Hide ---------- */
export function saveCode(code: string | null) { set({ code }); remember(); }
export function hide() {
  if (state.hidden) return;
  leavingHide = false;
  clearFlights();
  set({ hidden: true, flying: false });
  remember();
  writeMark("pushState", i + 1, { s: "hidden" });
}
const reveal = () => { leavingHide = false; set({ hidden: false }); remember(); };
export function unhide() {
  if (!state.hidden || leavingHide) return;
  leavingHide = true;
  travel(-1, () => { reveal(); swap(alive(state.entry) ? state.entry : START); });
}
/** Forgotten code: drops everything unsent and keeps earlier messages out of sight. */
export function startOver() {
  if (!state.hidden || leavingHide) return;
  stack = [START];
  set({ ...blank, code: null, since: Date.now(), entry: START });
  remember();
  scene.newEvening("child");
  leavingHide = true;
  travel(-(i + 1), () => { reveal(); i = 0; swap(START); });
}