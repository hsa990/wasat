"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ParentId } from "@/lib/domain/types";
import { useChild, useCounsellor, useLoaded } from "@/lib/store/store";
import css from "./live.module.css";

type Seat = "child" | "parent" | "counsellor";
const NAME: Record<ParentId, string> = { mum: "ماما", dad: "بابا" };
/** The width each page is laid out for. It is then drawn smaller or larger to fill its frame. */
const WIDTH: Record<Seat, number> = { child: 390, parent: 390, counsellor: 620 };

function Screen({ seat, title, src, lit, children }: { seat: Seat; title: string; src: string; lit: boolean; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const fit = () => {
      const b = box.current, f = frame.current; if (!b || !f) return;
      const scale = b.clientWidth / WIDTH[seat]; f.style.height = `${b.clientHeight / scale}px`; f.style.transform = `scale(${scale})`;
    };
    fit(); const size = new ResizeObserver(fit); size.observe(box.current!); return () => size.disconnect();
  }, [seat]);
  return (
    <section className={css.seat} data-seat={seat} data-lit={lit ? "" : undefined} aria-labelledby={`seat-${seat}`}>
      <div className={css.head}><h2 id={`seat-${seat}`}>{title}</h2>{children}</div>
      <div ref={box} className={css.box}><iframe ref={frame} src={src} title={title} style={{ width: WIDTH[seat] }} /></div>
    </section>
  );
}

const frameOf = (seat: Seat) => document.querySelector<HTMLIFrameElement>(`[data-seat="${seat}"] iframe`)?.contentWindow;
/**
 * Changes who is signed in on the parent's screen without loading it again. Next.js puts its own `replaceState` on the page's history once it
 * has started, and `useSearchParams` follows it. Before that, or if the frame has left for another page, the address is loaded instead.
 */
function signIn(p: ParentId) {
  const w = frameOf("parent"), to = `/parent?as=${p}`; if (!w) return;
  const here = w.location.pathname === "/parent";
  if (here && new URLSearchParams(w.location.search).get("as") === p) return;
  if (here && Object.hasOwn(w.history, "replaceState")) w.history.replaceState(null, "", to); else w.location.replace(to);
}

/** After sending, the letter folds into the lantern and the lid shuts (ms). The lantern flies then, and is down a moment before the window is lit. */
const SHUT = 880, LIT = 120, STEPS = 24;
/** The child's own envelope (components/child/flight.ts) crossing to the paper on the parent's screen, moving as the lantern does in the 3D world. Empty, like that one. */
function Crossing({ sentAt, flight }: { sentAt: number; flight: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [a, b] = (["child", "parent"] as const).map((s) => document.querySelector(`[data-seat="${s}"] .${css.box}`)!.getBoundingClientRect()) as [DOMRect, DOMRect];
    const mid = a.x + a.width / 2, x1 = b.x + b.width / 2, x0 = mid + (x1 - mid) * 0.2, y0 = a.y + a.height * 0.42, y1 = b.y + b.height * 0.7, rise = Math.min(96, a.height * 0.13), lean = x1 < x0 ? -8 : 8;
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      const k = i / STEPS, t = k * k * k * (k * (k * 6 - 15) + 10), arc = 4 * t * (1 - t);
      return { transform: `translate(${x0 + (x1 - x0) * t}px, ${y0 + (y1 - y0) * t - rise * arc}px) rotate(${lean * Math.sin(t * Math.PI * 2)}deg) scale(${0.7 + 0.3 * arc})`, opacity: Math.min(1, t / 0.05, (1 - t) / 0.03) };
    });
    const going = ref.current!.animate(frames, { delay: SHUT - (Date.now() - sentAt), duration: Math.max(1, flight - SHUT - LIT), fill: "both" });
    return () => going.cancel();
  }, [sentAt, flight]);
  return (
    <div aria-hidden className={css.sky} data-crossing>
      <div ref={ref} className={css.letter}>
        <svg viewBox="0 0 96 64"><rect x=".5" y=".5" width="95" height="63" rx="6" fill="#fff6e6" stroke="#d9c3a0" /><path d="M2 61 36 30h24l34 31" fill="#f8ead2" stroke="#d9c3a0" strokeLinejoin="round" /><path d="M2 3h92L52 36q-4 3-8 0z" fill="#fffaf0" stroke="#d9c3a0" strokeLinejoin="round" /><circle cx="48" cy="34" r="6.5" fill="#ffc857" stroke="#c98a1b" /></svg>
      </div>
    </div>
  );
}

/**
 * The three sides of one story at the same moment. Each screen is the real page in its own frame; they share this tab's demo data,
 * so what the child sends is seen to arrive.
 */
export default function Live() {
  const { messages } = useChild(), { requests, alerts } = useCounsellor(), loaded = useLoaded();
  const [parent, setParent] = useState<ParentId>("mum"), [news, setNews] = useState<{ text: string; to: Seat; who?: ParentId } | null>(null);
  const [post, setPost] = useState<{ sentAt: number; flight: number } | null>(null);
  const before = useRef<Map<string, string> | null>(null), landing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = (p: ParentId) => { setParent(p); signIn(p); };
  /* The parent's frame asks this page, and this page asks the child's: both then wait for the same lantern. */
  useEffect(() => { window.wasatFlight = () => frameOf("child")?.wasatFlight?.() ?? 0; return () => { delete window.wasatFlight; clearTimeout(landing.current); }; }, []);

  useEffect(() => {
    if (!loaded) return;
    const now = new Map<string, string>([...messages.map((m) => [m.id, m.status] as const), ...requests.map((r) => [r.id, r.status] as const), ...alerts.map((a) => [a.id, a.status] as const)]);
    const old = before.current; before.current = now;
    /* The server's empty start is not news. */
    if (!old || !old.size) return;
    /* Newer news takes the place of a letter still on its way, so an alert is never covered by one, nor seen with one. */
    const tell = (next: { text: string; to: Seat; who?: ParentId }) => { clearTimeout(landing.current); setPost(null); setNews(next); };
    const changed = (id: string, status: string) => now.get(id) === status && old.get(id) !== status;
    for (const a of alerts) if (changed(a.id, "open")) { tell({ to: "counsellor", text: "الكلام فيه خطر على الطفل، فوصل تنبيه للمرشد." }); return; }
    for (const m of messages) {
      if (changed(m.id, "sent")) {
        const arrived = { to: "parent", who: m.to, text: m.kind ? `الطفل أرسل طلب ل${NAME[m.to]}.` : `رسالة الطفل وصلت ل${NAME[m.to]}.` } as const, flight = window.wasatFlight?.() ?? 0, sentAt = m.sentAt ?? Date.now();
        show(m.to); if (!flight) { tell(arrived); return; }
        clearTimeout(landing.current); setNews(null); setPost({ sentAt, flight });
        landing.current = setTimeout(() => tell(arrived), sentAt + flight - Date.now()); return;
      }
      if (changed(m.id, "planned")) { tell({ to: "child", text: `${NAME[m.to]} اختار${m.to === "mum" ? "ت" : ""} الوقت، والموعد وصل للطفل.` }); return; }
      if (changed(m.id, "replied")) { tell({ to: "child", text: `${NAME[m.to]} ردّ${m.to === "mum" ? "ت" : ""}، والرد وصل للطفل.` }); return; }
    }
    for (const r of requests) {
      if (changed(r.id, "new")) { tell({ to: "counsellor", text: "الطفل طلب موعد، والطلب وصل للمرشد." }); return; }
      if (changed(r.id, "scheduled")) { tell({ to: "child", text: "المرشد حدّد الموعد." }); return; }
    }
  }, [loaded, messages, requests, alerts]);
  useEffect(() => { if (!news) return; const t = setTimeout(() => setNews(null), 7000); return () => clearTimeout(t); }, [news]);
  /* On a phone one screen shows at a time, so the row turns to the one where something has just happened. */
  const row = useRef<HTMLDivElement>(null), to = news?.to;
  useEffect(() => {
    const r = row.current; if (!news || !to || !r || r.scrollWidth <= r.clientWidth + 1) return;
    const seat = r.querySelector(`[data-seat="${to}"]`)!.getBoundingClientRect(), view = r.getBoundingClientRect();
    r.scrollBy({ left: seat.x + seat.width / 2 - (view.x + view.width / 2), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [news, to]);

  return (
    <main className={`${css.page} on-night`}>
      <header className={css.top}>
        <Link href="/" className={css.home} aria-label="وَسَط، الصفحة الرئيسية">وَسَط</Link>
        <h1>الطفل، وأهله، والمرشد في نفس اللحظة</h1>
        <p role="status" className={css.news} data-on={news ? "" : undefined}>{news?.text ?? "ابدأ من شاشة الطفل: اكتب رسالة وأرسلها، وشوفها توصل."}</p>
      </header>
      <div ref={row} className={css.row}>
        <Screen seat="child" title="الطفل" src="/child" lit={news?.to === "child"} />
        <Screen seat="parent" title={NAME[parent]} src="/parent?as=mum" lit={news?.to === "parent" && news.who === parent}>
          <div className={css.switch} role="group" aria-label="مين فاتح الشاشة">
            {(["dad", "mum"] as const).map((p) => <button key={p} type="button" aria-pressed={p === parent} onClick={() => show(p)}>{NAME[p]}</button>)}
          </div>
        </Screen>
        <Screen seat="counsellor" title="المرشد" src="/counsellor" lit={news?.to === "counsellor"} />
      </div>
      {post && <Crossing key={post.sentAt} {...post} />}
    </main>
  );
}
