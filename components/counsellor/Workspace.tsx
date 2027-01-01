"use client";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MeetingRequest, RiskAlert } from "@/lib/domain/types";
import { useCounsellor, useDemoFlags } from "@/lib/store/store";
import { ActionButton, Announcer, ErrorNote, formatTime, useAction } from "@/components/ui";
import AlertDetail from "./AlertDetail";
import List, { AlertIcon, rowId } from "./List";
import RequestDetail from "./RequestDetail";
import { HelplineRow, Loading, openLink, Shell, StatusLabel, type Selection } from "./parts";
import { ago, alertCount, byUrgency, dayKey, formatDay } from "./text";
import { WeekBoard } from "./WeekBoard";

const PATHNAME = "/counsellor";

export default function Workspace() {
  const { requests, alerts } = useCounsellor();
  const { offline } = useDemoFlags();
  const params = useSearchParams();
  const a = params.get("a"), r = params.get("r");
  const key = a ? `a:${a}` : r ? `r:${r}` : "";
  const selection: Selection = a ? { kind: "a", id: a } : r ? { kind: "r", id: r } : null;

  /** 0 until the browser has the real data: dates are never rendered on the server. */
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const fromList = useRef(false), toOverview = useRef(false), listScroll = useRef(0), previous = useRef<string | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (now && !offline) setLoaded(true); }, [now, offline]);

  const announce = useCallback((m: string) => setMessage((old) => (old === m ? `${m}\u200b` : m)), []);

  const select = (s: Selection) => {
    if (!s) return;
    const url = `${PATHNAME}?${s.kind}=${s.id}`;
    /* The second click of a double click arrives before the page has changed. It must not add another step to the history. */
    if (window.location.search === `?${s.kind}=${s.id}`) { heading.current?.focus(); return; }
    if (key) window.history.replaceState(null, "", url);
    else { listScroll.current = window.scrollY; fromList.current = true; window.history.pushState(null, "", url); }
  };
  const openOverview = () => {
    if (!key) { heading.current?.focus(); return; }
    toOverview.current = true;
    window.history.pushState(null, "", PATHNAME);
  };
  const back = () => {
    if (fromList.current) window.history.back();
    else window.history.replaceState(null, "", PATHNAME);
  };

  useLayoutEffect(() => {
    if (!now) return;
    const before = previous.current;
    previous.current = key;
    /* Coming from the demo tools the focus would stay on their button. On a phone the overview is the list itself. */
    if (before === null && document.activeElement?.closest("[data-demo-tools]")) (heading.current?.offsetParent ? heading.current : document.getElementById("open-alerts"))?.focus({ preventScroll: true });
    if (before === null || before === key) return;
    setMessage("");
    if (key) { window.scrollTo(0, 0); document.getElementById("detail")?.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); }
    else if (toOverview.current) {
      toOverview.current = fromList.current = false;
      document.getElementById("detail")?.scrollTo(0, 0); heading.current?.focus({ preventScroll: true });
    } else {
      fromList.current = false;
      window.scrollTo(0, listScroll.current);
      const [kind, id] = before.split(":");
      if (id) document.getElementById(rowId({ kind: kind as "r" | "a", id }))?.focus({ preventScroll: true });
    }
  }, [key, now]);

  const overview = { current: !key, onOpen: openOverview };
  if (!now) return <Shell overview={overview}><Loading /></Shell>;
  if (!loaded && offline) return <Shell today={formatDay(now)}><LoadFailed /></Shell>;

  const request = selection?.kind === "r" ? requests.find((x) => x.id === selection.id) : undefined;
  const alert = selection?.kind === "a" ? alerts.find((x) => x.id === selection.id) : undefined;
  const draft = { draft: drafts[key] ?? "", setDraft: (v: string) => setDrafts((d) => ({ ...d, [key]: v })) };

  return (
    <Shell today={formatDay(now)} overview={overview}>
      <Announcer message={message} />
      <div role="status">
        {offline ? <p className="border-b border-rule bg-white px-5 py-2.5 text-[0.9375rem] font-medium wide:px-8">الاتصال مقطوع. اللي قدامك آخر نسخة وصلت، والتغييرات ما تنحفظ لين يرجع الاتصال.</p> : null}
      </div>
      <main className="flex min-h-0 flex-1 flex-col wide:grid wide:grid-cols-[clamp(300px,26vw,360px)_minmax(0,1fr)]">
        {/* The outer direction only puts the scrollbar on the outside edge, clear of the rows. */}
        <div dir="ltr" className={`flex-1 bg-paper-2 wide:block wide:overflow-y-auto ${selection ? "hidden" : "flex flex-col"}`}>
          <div dir="rtl" className="flex min-h-full flex-1 flex-col">
            <List requests={requests} alerts={alerts} selection={selection} onSelect={select} now={now} />
          </div>
        </div>
        <div id="detail" className={`has-bar flex-1 px-5 pt-4 pb-14 wide:block wide:overflow-y-auto wide:px-10 wide:py-8 ${selection ? "" : "hidden"}`}>
          {/* A container on wide screens only: on a phone the action bar must be fixed to the window, not to this box. */}
          <div className="mx-auto max-w-[1320px] wide:@container wide:mx-0 wide:min-h-full">
            {selection ? (
              <button type="button" onClick={back} className="btn btn-text -ms-3 mb-3 wide:hidden">
                <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m7 3 6 6-6 6" /></svg>
                رجوع للقائمة
              </button>
            ) : null}
            {request ? <RequestDetail key={key} request={request} requests={requests} now={now} headingRef={heading} announce={announce} {...draft} />
              : alert ? <AlertDetail key={key} alert={alert} source={alert.source === "request" ? requests.find((x) => x.id === alert.sourceId) : undefined} headingRef={heading} announce={announce} onSelect={select} {...draft} />
              : selection ? <Missing headingRef={heading} />
              : <Overview headingRef={heading} requests={requests} alerts={alerts.filter((x) => x.status === "open")} now={now} onSelect={select} />}
          </div>
        </div>
      </main>
    </Shell>
  );
}

/** The one thing each open request is waiting for, or null when it only waits for its day. */
function nextStep(r: MeetingRequest, now: number) {
  if (r.status === "new") return "أبدأ المراجعة";
  if (r.status === "in_review") return "أختار الموعد";
  if (r.status === "met") return "أوثّق المتابعة";
  return r.status === "scheduled" && r.slot && r.slot <= now ? "أسجّل اللقاء" : null;
}

const CARD = "rounded-[18px] bg-white shadow-[0_1px_0_var(--color-rule),0_18px_36px_-28px_rgb(36_27_71/0.5)]";
/** The stages a request stands in while it is open, in order. */
const STAGES = ["new", "in_review", "scheduled", "met"] as const;

function Overview({ requests, alerts, now, onSelect, headingRef }: { requests: MeetingRequest[]; alerts: RiskAlert[]; now: number; onSelect: (s: Selection) => void; headingRef: React.Ref<HTMLHeadingElement> }) {
  const waiting = requests.filter((r) => nextStep(r, now)).length;
  const booked = requests.filter((r) => r.status === "scheduled" && r.slot && r.slot >= dayKey(now)).sort((x, y) => x.slot! - y.slot!);
  const latest = alerts[0];
  return (
    <div className="grid gap-7">
      {latest ? (
        <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-[18px] bg-danger px-8 py-7 text-white">
          <div className="min-w-0">
            <h2 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-[1.125rem]"><AlertIcon size={22} />{alertCount(alerts.length)}</h2>
            <p className="mt-1 text-[2.25rem] leading-snug font-bold">{latest.childName}</p>
            <p className="tabular-nums">{latest.source === "message" ? "الرسالة موقوفة، وما وصلت لأحد من الأهل. " : ""}وصل التنبيه {ago(latest.createdAt, now)}.</p>
          </div>
          <button type="button" className="btn btn-primary min-h-[60px] px-8 text-[1.125rem]" onClick={() => onSelect({ kind: "a", id: latest.id })}>أفتح أحدث تنبيه</button>
        </header>
      ) : <h2 ref={headingRef} tabIndex={-1} className="text-[2.25rem] leading-tight font-bold">{waiting ? "طلبات تنتظر خطوة منك" : "ما فيه شي ينتظرك الحين"}</h2>}
      <section aria-labelledby="waiting">
        <h3 id="waiting" className="mb-3 text-[1.25rem]">الخطوة الجاية في كل طلب</h3>
        <ol className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
          {STAGES.map((stage) => {
            const here = requests.filter((r) => r.status === stage).sort(byUrgency);
            return (
              <li key={stage} className="flex min-h-[236px] flex-col gap-3 rounded-[22px] bg-paper-2 p-3">
                <div className="flex items-center justify-between px-2 pt-1 font-semibold"><StatusLabel status={stage} /><span className="text-ink-2 tabular-nums">{here.length}</span></div>
                {here.length ? here.map((r) => {
                  const step = nextStep(r, now);
                  return (
                    <a key={r.id} className={`${CARD} group flex flex-1 flex-col gap-1 p-4 text-ink no-underline`} {...openLink({ kind: "r", id: r.id }, onSelect)}>
                      <span className="text-[1.375rem] leading-normal font-bold">{r.childName}</span>
                      <span className="text-[0.9375rem] text-ink-2 tabular-nums">{r.status === "scheduled" && r.slot ? `${formatDay(r.slot)}، ${formatTime(r.slot)}` : `وصل ${ago(r.createdAt, now)}`}</span>
                      {r.note ? <span className="mt-1 line-clamp-2 leading-relaxed">{r.note}</span> : null}
                      <span className={`mt-auto flex min-h-11 items-center justify-center rounded-[12px] px-3 pt-0.5 font-semibold transition-colors duration-150 ${step ? "bg-night-2 text-paper group-hover:bg-night" : "border-2 border-rule text-ink group-hover:border-ink"}`}>{step ?? "أفتح الطلب"}</span>
                    </a>
                  );
                }) : <p className="grid flex-1 place-items-center rounded-[18px] border-2 border-dashed border-rule px-3 text-center text-[0.9375rem] text-ink-2">ما فيه طلبات هنا</p>}
              </li>
            );
          })}
        </ol>
      </section>
      <section aria-labelledby="agenda" className={`${CARD} px-6 pt-5 pb-4`}>
        <h3 id="agenda" className="mb-3 text-[1.25rem]">مواعيد أيام العمل الجاية</h3>
        <WeekBoard booked={booked} now={now} onSelect={onSelect} />
      </section>
      <HelplineRow />
    </div>
  );
}

function Missing({ headingRef }: { headingRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <div className="max-w-[52ch]">
      <h2 ref={headingRef} tabIndex={-1} className="text-[1.75rem]">ما لقينا اللي تدوّر عليه</h2>
      <p className="mt-1">يمكن البيانات رجعت من البداية، أو الرابط تغيّر. اختر شي ثاني من القائمة.</p>
    </div>
  );
}

/** Shown when the first load fails. It recovers by itself as soon as the connection is back. */
function LoadFailed() {
  const { run, pending, error } = useAction(async () => {
    await new Promise((done) => setTimeout(done, 500));
    return { ok: false, error: "offline" } as const;
  });
  return (
    <main className="grid flex-1 content-center justify-items-center px-5 pb-24 text-center">
      <h2 className="text-[1.75rem]">ما قدرنا نفتح الطلبات</h2>
      <p className="mt-1 mb-6 max-w-[44ch]">الاتصال مقطوع. ما ضاع شي، وتطلع لك الطلبات أول ما يرجع الاتصال.</p>
      <ActionButton pending={pending} pendingText="نحاول…" onClick={() => run()}>أحاول مرة ثانية</ActionButton>
      <div className="mt-4 min-h-8">{error ? <ErrorNote>الاتصال للحين مقطوع.</ErrorNote> : null}</div>
    </main>
  );
}
