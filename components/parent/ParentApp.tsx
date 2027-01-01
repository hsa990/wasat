"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { scene } from "@/components/scene/bus";
import { Announcer, StepHeading, formatDateTime } from "@/components/ui";
import type { Message, ParentId } from "@/lib/domain/types";
import { api, useDemoFlags, useParent } from "@/lib/store/store";
import { House, PARENT_NAME, Sheet } from "./House";
import { ReplyFlow } from "./ReplyFlow";
import { TimeFlow } from "./TimeFlow";
import css from "./parent.module.css";

const AT_REST = { shot: "support", target: null, feelings: [] } as const;
/** A double click leads there once, so Back never seems to do nothing. */
const go = (query: string) => { if (window.location.search !== query) window.history.pushState(null, "", `/parent${query}`); };

export default function ParentApp() {
  const params = useSearchParams();
  const as = params.get("as");
  /* Forward is leftward in Arabic: deeper screens come in from the left and the way back from the right, whichever button or browser key led there. */
  const depth = as !== "mum" && as !== "dad" ? 0 : params.get("m") ? 2 : 1;
  const [seen, setSeen] = useState({ depth, back: false });
  if (seen.depth !== depth) setSeen({ depth, back: depth < seen.depth });
  return (
    <main className={seen.back ? css.backward : undefined}>
      {as === "mum" || as === "dad" ? <Parent key={as} p={as} openId={params.get("m")} /> : <SignIn />}
    </main>
  );
}

/** The house being pointed at answers in the picture. The same for both, and nothing is lit before that. */
const point = (target: ParentId | null) => { if (scene.get().shot === "support") scene.direct({ target }); };

function SignIn() {
  useEffect(() => { scene.direct({ ...AT_REST, clock: "parents" }); }, []);
  return (
    <Sheet at="sign-in" className={css.entry} foot={
      <div className="panel-foot">
        <p className={css.small}>هذا نموذج وبياناته خيالية، عشان كذا تدخل بدون كلمة مرور.</p>
        <Link href="/" className={`${css.barBtn} justify-self-start`}>الصفحة الرئيسية</Link>
      </div>
    }>
      <StepHeading step="sign-in" kind="moment">رسائل طفلك توصلك هنا</StepHeading>
      <p className="mt-3">تقرا اللي كتبه لك، ونساعدك ترد بكلام يطمّنه.</p>
      {/* Same left/right order as the two houses in the picture. */}
      <div className={`${css.choice} mt-6`} dir="ltr">
        {(["mum", "dad"] as const).map((p) => (
          <button key={p} type="button" dir="rtl" className={`clay-choice ${css.door}`} onClick={() => go(`?as=${p}`)}
            onPointerEnter={() => point(p)} onPointerDown={() => point(p)} onFocus={() => point(p)} onPointerLeave={() => point(null)} onBlur={() => point(null)}>
            <House p={p} size={56} />
            <span>دخول {PARENT_NAME[p]}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** In the frames of /live a new message shows here when the lantern lands on the child's screen. Anywhere else there is no wait. The data itself is never held back. */
const flightTime = () => { try { return window.parent === window ? 0 : window.parent.wasatFlight?.() ?? 0; } catch { return 0; } };
function useLanded(all: Message[]) {
  const [, look] = useState(0), flight = typeof window === "undefined" ? 0 : flightTime(), now = Date.now();
  const left = (m: Message) => { const ms = m.status === "sent" ? (m.sentAt ?? 0) + flight - now : 0; return ms > flight ? 0 : Math.max(0, ms); };
  const next = Math.min(...all.map(left).filter(Boolean));
  useEffect(() => { if (next === Infinity) return; const t = setTimeout(() => look((n) => n + 1), next); return () => clearTimeout(t); });
  return next === Infinity ? all : all.filter((m) => !left(m));
}

function Parent({ p, openId }: { p: ParentId; openId: string | null }) {
  const messages = useLanded(useParent(p).messages);
  const [ready, setReady] = useState(false);
  const [announcement, say] = useState("");
  useEffect(() => { setReady(true); }, []);

  const open = openId ? messages.find((m) => m.id === openId) : undefined;
  const openInbox = useCallback(() => go(`?as=${p}`), [p]);
  /* The lantern stands at this window only while a message here waits. Otherwise it is where the sign-in left it, in
     the middle: the same picture for both parents, so it says nothing about the other one. */
  const waiting = messages.some((m) => m.status === "sent" || m.status === "read");
  useEffect(() => { if (ready && !open) scene.direct(waiting ? { clock: p, shot: "parent", target: p, feelings: [] } : { ...AT_REST, clock: p }); }, [ready, open, waiting, p]);

  return (
    <>
      <Announcer message={announcement} />
      {!ready ? (
        <Sheet at="loading" aria-busy="true" enter="">
          <h1 className="text-[1.875rem] leading-[1.35] wide:text-[2.125rem]">رسائلك</h1>
          <p className="mt-3 mb-6">نفتح رسائلك…</p>
        </Sheet>
      ) : open ? (
        <Letter key={open.id} p={p} m={open} onBack={openInbox} say={say} />
      ) : openId ? (
        <Missing p={p} onBack={openInbox} />
      ) : (
        <Inbox p={p} messages={messages} />
      )}
    </>
  );
}

const Marker = ({ p }: { p: ParentId }) => <span className={css.who}><House p={p} />{PARENT_NAME[p]}</span>;
const When = ({ at }: { at: number }) => <time dateTime={new Date(at).toISOString()}>{formatDateTime(at)}</time>;
const STATE: Partial<Record<Message["status"], string>> = { sent: "رسالة جديدة", read: "تنتظر ردّك", replied: "رددت عليها" };
const ASKED: Partial<Record<Message["status"], string>> = { sent: "طلب وقت جديد", read: "ينتظر تختار وقت", cancelled: "ليان ألغت الطلب" };
const stateOf = (m: Message) => (m.kind !== "time" ? STATE[m.status] : m.status === "planned" ? `موعدكم ${formatDateTime(m.slot!)}` : ASKED[m.status]);

function Inbox({ p, messages }: { p: ParentId; messages: Message[] }) {
  return (
    <Sheet at="inbox" bar={
      <div className={css.bar}>
        <Marker p={p} />
        <button type="button" className={css.barBtn} onClick={() => go("")}>خروج</button>
      </div>
    }>
      <StepHeading step="inbox" kind="task">رسائلك</StepHeading>
      {messages.length === 0 ? (
        <p className="mt-3 mb-6">ما وصلتك رسائل. أي رسالة من ليان بتطلع لك هنا.</p>
      ) : (
        <ul className={`${css.list} mt-3 mb-3`}>
          {messages.map((m) => (
            <li key={m.id}>
              <button type="button" className={`${css.row} ${m.status === "sent" ? css.unread : ""}`} onClick={() => go(`?as=${p}&m=${encodeURIComponent(m.id)}`)}>
                <span className={css.excerpt}>{m.text}</span>
                <span className={css.meta}>
                  <span className={css.state}>{stateOf(m)}</span>
                  <When at={m.sentAt ?? m.createdAt} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function Missing({ p, onBack }: { p: ParentId; onBack: () => void }) {
  return (
    <Sheet at="missing" bar={<div className={css.bar}><Marker p={p} /></div>}
      foot={<div className="panel-foot"><button type="button" className="btn btn-primary" onClick={onBack}>أفتح رسائلي</button></div>}>
      <StepHeading step="missing" kind="task">ما لقينا هالرسالة</StepHeading>
      <p className="mt-3">يمكن الرابط قديم. رسائلك كلها في القائمة.</p>
    </Sheet>
  );
}

function Letter({ p, m, onBack, say }: { p: ParentId; m: Message; onBack: () => void; say: (t: string) => void }) {
  const [openedReplied] = useState(m.status === "replied");
  const justSent = m.status === "replied" && !openedReplied;
  const [openedDone] = useState(m.status === "planned" || m.status === "cancelled"), planned = m.status === "planned" && !openedDone;

  const { offline } = useDemoFlags();

  /* Tried again when the connection returns, so the child is not left with «sent» for a message being read. */
  useEffect(() => { if (m.status === "sent" && !offline) void api.parent(p).markRead(m.id); }, [p, m.id, m.status, offline]);
  useEffect(() => { scene.direct(openedReplied || openedDone ? { ...AT_REST, clock: p } : { clock: p, shot: justSent || planned ? "parentSent" : "parent", target: p, feelings: [] }); }, [p, justSent, planned, openedReplied, openedDone]);
  useEffect(() => { if (justSent) say("وصل ردّك لليان."); }, [justSent, say]);

  const bar = (
    <div className={`${css.bar} ${css.lined}`}>
      <button type="button" className={css.barBtn} onClick={onBack}>كل الرسائل</button>
      <Marker p={p} />
    </div>
  );

  if (m.kind === "time") return <TimeFlow p={p} m={m} bar={bar} onBack={onBack} say={say} />;
  if (m.status === "replied" && m.reply) {
    return (
      <Sheet at={justSent ? "sent" : "replied"} bar={bar} enter={justSent ? css.arrive : css.step} foot={
        <div className={`panel-foot ${css.foot}`}>
          <button type="button" className="btn btn-primary" onClick={onBack}>أرجع لرسائلي</button>
        </div>
      }>
        <StepHeading step={justSent ? "sent" : "replied"} kind={justSent ? "moment" : "task"}>{justSent ? "وصل ردّك لليان" : "ردّك على ليان"}</StepHeading>
        <p className={`${css.letter} mt-3`}>{m.reply.text}</p>
        <p className={`${css.small} mt-2`}><When at={m.reply.at} /></p>
        <h2 className="mt-6 text-[1.0625rem]">ردّك كان على هالرسالة</h2>
        <p className={`${css.said} mt-1 mb-4`}>{m.text}</p>
      </Sheet>
    );
  }
  return <ReplyFlow p={p} m={m} bar={bar} say={say} />;
}
