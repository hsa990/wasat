"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { scene, type Direction } from "@/components/scene/bus";
import { Announcer } from "@/components/ui";
import { ACTIVE_REQUEST } from "@/lib/domain/service";
import type { FeelingId, MeetingRequest, Message } from "@/lib/domain/types";
import { FEELINGS } from "@/lib/feelings";
import { useChild } from "@/lib/store/store";
import { EyeOff } from "./art";
import { calm, canFly } from "./flight";
import { back, boot, canGoBack, draftKey, hide, landed, useFlow, type Entry, type Flow } from "./flow";
import HideScreen from "./HideScreen";
import { Inbox, RequestView } from "./inbox";
import { Panel, useMotionPaused } from "./Panel";
import { Bye, Held, MeetingNote, MessageView, OnTheWay, Review, Support, Write } from "./send";
import { Time, TimeView } from "./time";
import { CodeSetup, Ending, Feelings, Story, Threshold } from "./start";
import "./child.css";

const NONE: Direction["feelings"] = [];
/** The lantern lands after about 2.9 s in the 3D world. The paper returns once the window is lit. */
const FLIGHT = 3000;
declare global { interface Window { wasatFlight?: () => number } }
/** For /live, which shows what was sent as arrived only when the lantern lands: how long a flight that starts now takes, 0 when none can be seen. */
if (typeof window !== "undefined") window.wasatFlight = () => (canFly() ? FLIGHT : 0);
/** How much is written: the lantern beside the text brightens with it. */
const written = (text: string) => Math.min(1, text.trim().length / 80);
/** The light on the paper: the plain average of the chosen feelings. */
function lampOf(picks: readonly FeelingId[]) {
  if (!picks.length) return "#FFC857";
  const colours = picks.map((id) => FEELINGS.find((f) => f.id === id)!.color);
  return `rgb(${[1, 3, 5].map((at) => Math.round(colours.reduce((sum, c) => sum + parseInt(c.slice(at, at + 2), 16), 0) / colours.length)).join(" ")})`;
}
const keyOf = (e: Entry) => `${e.s}:${"beat" in e ? e.beat : "id" in e ? e.id : "to" in e ? `${e.to}${e.kind ?? ""}` : ""}`;

function shotFor(flow: Flow, message?: Message): Partial<Direction> {
  const e = flow.entry, feelings = flow.picks;
  switch (e.s) {
    case "story": return { shot: "story", beat: e.beat, feelings: NONE, target: null };
    case "ending": return { shot: "story", beat: 3, feelings: NONE, target: null };
    case "feelings": return { shot: "feelings", feelings, target: null };
    case "support": case "time": case "inbox": return { shot: "support", feelings, target: null };
    case "write": return { shot: "write", feelings, target: e.to, progress: written(flow.drafts[draftKey(e.to, e.kind)]) };
    case "review": return { shot: "review", feelings, target: e.to };
    case "note": return { shot: "write", feelings, target: "counsellor", progress: written(flow.note) };
    case "request": return { shot: flow.flying ? "travel" : "waiting", feelings, target: "counsellor" };
    case "held": return { shot: "held", feelings, target: null };
    case "bye": return { shot: "waiting", feelings, target: null };
    case "sent": case "thread":
      if (!message) return { shot: "support", feelings, target: null };
      if (message.status === "held") return { shot: "held", feelings, target: null };
      if (message.reply || message.status === "planned") return { shot: "reply", feelings, target: message.to };
      return { shot: e.s === "sent" && flow.flying ? "travel" : "waiting", feelings, target: message.to };
    default: return { shot: "threshold", feelings: NONE, target: null };
  }
}

function Step({ flow, messages, requests, message }: { flow: Flow; messages: Message[]; requests: MeetingRequest[]; message?: Message }) {
  const e = flow.entry;
  const active = requests.find((r) => ACTIVE_REQUEST.includes(r.status));
  if (flow.flying && e.s === "sent" && message) return <OnTheWay to={message.to} asks={message.kind === "time"} />;
  if (flow.flying && e.s === "request") return <OnTheWay to="counsellor" />;
  switch (e.s) {
    case "code": return <CodeSetup />;
    case "story": return <Story beat={e.beat} />;
    case "ending": return <Ending flow={flow} />;
    case "feelings": return <Feelings flow={flow} />;
    case "support": return <Support flow={flow} messages={messages} active={active} />;
    case "time": return <Time messages={messages} />;
    case "write": return <Write to={e.to} kind={e.kind} flow={flow} />;
    case "review": return <Review to={e.to} kind={e.kind} flow={flow} />;
    case "sent": return message?.kind === "time" ? <TimeView message={message} justSent /> : <MessageView message={message} justSent />;
    case "thread": return message?.status === "held" ? <Held from="message" text={message.text} reviewed={message.reviewedAt !== undefined} /> : message?.kind === "time" ? <TimeView message={message} justSent={false} /> : <MessageView message={message} justSent={false} />;
    case "held": return <Held from={e.from} />;
    case "note": return active ? <RequestView request={active} /> : <MeetingNote flow={flow} />;
    case "request": return <RequestView request={active ?? requests[0]} />;
    case "inbox": return <Inbox messages={messages} />;
    case "bye": return <Bye flow={flow} />;
    default: return <Threshold flow={flow} messages={messages} />;
  }
}

export default function Journey() {
  const flow = useFlow();
  const data = useChild();
  const { ready, hidden, entry, since } = flow;
  const messages = useMemo(() => data.messages.filter((m) => m.createdAt >= since), [data.messages, since]);
  /* A request stays manageable after "start again", because only one can be active. Its old note stays out of sight. */
  const requests = useMemo(() => data.requests.map((r) => (r.createdAt >= since ? r : { ...r, note: "" })), [data.requests, since]);
  const message = "id" in entry ? messages.find((m) => m.id === entry.id) : undefined;

  useLayoutEffect(() => boot(), []);
  const paused = useMotionPaused();
  const travelling = flow.flying && (entry.s === "sent" || entry.s === "request");
  const step = keyOf(entry) + (travelling ? ":way" : "");

  /* Next.js may add the page's own title after this runs, so the right one is put back whenever the head changes. */
  useLayoutEffect(() => {
    if (!ready) return;
    /* The script in the page's head holds back what must not be seen; from here on this does. */
    const page = document.documentElement; delete page.dataset.wait;
    if (hidden) page.dataset.hidden = "true"; else delete page.dataset.hidden;
    const title = hidden ? "نجوم" : "وَسَط";
    const keep = () => { if (document.title !== title) document.title = title; };
    keep();
    const watch = new MutationObserver(keep);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => { watch.disconnect(); delete page.dataset.hidden; };
  }, [ready, hidden]);
  useEffect(() => {
    if (ready) scene.direct(hidden ? { clock: "child", shot: "still", feelings: NONE, target: null, progress: 0 } : { clock: "child", progress: 0, ...shotFor(flow, message) });
  }, [ready, hidden, flow, message]);
  useEffect(() => {
    if (!flow.flying) return;
    const t = setTimeout(landed, calm() ? 0 : FLIGHT);
    return () => clearTimeout(t);
  }, [flow.flying, paused]);

  /* The second press of a double press belongs to the screen that has just gone, so the new one ignores it. */
  const shownAt = useRef(0), touch = useRef(false);
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [step]);
  const guard = (e: React.MouseEvent) => {
    const age = performance.now() - shownAt.current;
    if ((e.detail > 1 && age < 600) || (touch.current && e.detail > 0 && age < 400)) { e.preventDefault(); e.stopPropagation(); }
  };

  if (hidden) return <HideScreen code={flow.code} />;
  return (
    <main aria-busy={!ready || undefined} onPointerDownCapture={(e) => { touch.current = e.pointerType === "touch"; }}>
      <div className="child-top on-night">
        <button type="button" className="btn btn-quiet" onClick={hide}><EyeOff />إخفاء</button>
        {canGoBack(entry) && !travelling && <button type="button" className="btn btn-quiet" onClickCapture={guard} onClick={back}>رجوع</button>}
      </div>
      <Panel first={!ready} step={step} dir={flow.dir} lamp={lampOf(flow.picks)} way={travelling} open={entry.s === "feelings"} onClickCapture={guard}>
        <Step key={step} flow={flow} messages={messages} requests={requests} message={message} />
      </Panel>
      <Announcer message={flow.undo ? "ألغيناها، وما وصل لأحد شي. تقدر ترجّع كلامك." : ""} />
    </main>
  );
}