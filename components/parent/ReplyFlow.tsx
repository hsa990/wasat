"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "@/components/scene/bus";
import { ActionButton, ErrorNote, StepHeading, useAction } from "@/components/ui";
import { TEXT_MAX } from "@/lib/domain/service";
import { letters } from "@/lib/domain/text";
import type { Analysis, Category, ErrorCode, Message, ParentId } from "@/lib/domain/types";
import { api } from "@/lib/store/store";
import { Sheet } from "./House";
import css from "./parent.module.css";

/** A result carries the text it was made for, and is only shown while the field still holds exactly that text. */
type Coach =
  | { k: "idle" } | { k: "checking"; first: boolean } | { k: "stale" } | { k: "skipped" } | { k: "down" }
  | { k: "failed"; code: ErrorCode }
  | { k: "result"; text: string; a: Analysis; still: boolean }
  | { k: "used"; original: string };

const CATEGORY: Record<Exclude<Category, "fine">, string> = {
  blame: "ممكن يوصل كأنه لوم",
  interrogation: "ممكن يوصل كأنه تحقيق",
  responsibility: "ممكن يحمّل ليان همّ مشاعرك",
  messenger: "ممكن يخلّي ليان مرسال بينكم",
  badmouthing: "ممكن يجرح ليان في أمها أو أبوها",
};

/** After the buttons change places, sending waits this long, so a double tap can never land on a send button. */
const SETTLE_MS = 600;

const calm = () => motion.isPaused() || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The suggestion as it stood on screen when it was chosen, or null when it was partly out of sight. */
interface Slip { text: string; x: number; y: number; width: number }
const within = (r: DOMRect, room: DOMRect) => r.top >= room.top - 2 && r.bottom <= room.bottom + 2;
function pick(words: HTMLElement | null, field: HTMLElement | null): Slip | null {
  const room = words?.closest(".panel-body")?.getBoundingClientRect();
  if (!words || !field || !room || calm()) return null;
  const r = words.getBoundingClientRect();
  return within(r, room) && within(field.getBoundingClientRect(), room) ? { text: words.innerText, x: r.right, y: r.top, width: r.width } : null;
}
/** A paper copy goes to the field, which already holds the words. Returns the way to stop it at once. */
function carry(slip: Slip, field: HTMLTextAreaElement) {
  const panel = field.closest<HTMLElement>(".panel")!, body = field.closest(".panel-body")!, to = field.getBoundingClientRect(), f = getComputedStyle(field);
  if (!within(to, body.getBoundingClientRect())) return () => {};
  /* The panel may still be gliding to its new height: aim at where the field will rest. */
  const rest = [panel, body].reduce((sum, el) => sum + new DOMMatrix(getComputedStyle(el).transform).m42, 0);
  const copy = document.createElement("p");
  copy.ariaHidden = "true"; copy.className = css.slip!; copy.dir = "rtl"; copy.textContent = slip.text;
  copy.style.cssText = `width:${slip.width}px;right:${document.documentElement.clientWidth - slip.x}px;top:${slip.y}px`;
  document.body.append(copy);
  const scale = parseFloat(f.fontSize) / parseFloat(getComputedStyle(copy).fontSize);
  const dx = to.right - parseFloat(f.borderRightWidth) - parseFloat(f.paddingRight) - slip.x;
  const dy = to.top - rest + parseFloat(f.borderTopWidth) + parseFloat(f.paddingTop) - slip.y;
  const time = { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }, late = { duration: 120, delay: 220, fill: "backwards" } as const;
  const move = copy.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }], { ...time, fill: "forwards" });
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, delay: 190, fill: "both" });
  const words = field.animate([{ color: "transparent" }, { color: f.color }], late);
  const stop = () => { copy.remove(); words.cancel(); };
  move.onfinish = stop;
  return stop;
}

const drafts = {
  get(key: string) { try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; } },
  set(key: string, v: string) { try { if (v) sessionStorage.setItem(key, v); else sessionStorage.removeItem(key); } catch { /* private mode: memory only */ } },
};

export function ReplyFlow({ p, m, bar, say }: { p: ParentId; m: Message; bar: React.ReactNode; say: (t: string) => void }) {
  const draftKey = `wasat-reply-draft-${p}-${m.id}-${m.createdAt}`;
  const [text, setText] = useState(() => drafts.get(draftKey));
  const [coach, setCoach] = useState<Coach>({ k: "idle" });
  const [problem, setProblem] = useState<string | null>(null);
  const [settling, setSettling] = useState(false);
  const run = useRef(0), settled = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const area = useRef<HTMLTextAreaElement>(null), reply = useRef<HTMLDivElement>(null), verdict = useRef<HTMLHeadingElement>(null);
  const words = useRef<HTMLParagraphElement>(null), slip = useRef<Slip | null>(null), stop = useRef<(() => void) | undefined>(undefined);
  const send = useAction((t: string) => api.parent(p).sendReply(m.id, t));
  const length = text.trim().length;

  useEffect(() => () => { run.current++; clearTimeout(settled.current); stop.current?.(); }, []);
  /* The field has its words and the focus before anything moves, so nothing depends on the movement. */
  useLayoutEffect(() => {
    const el = area.current;
    if (coach.k !== "used" || !el) return;
    el.focus();
    el.animate([{ borderColor: "var(--color-amber-edge)" }, { borderColor: "var(--color-amber-edge)" }], 600);
    if (slip.current) stop.current = carry(slip.current, el);
    slip.current = null;
  }, [coach]);
  useEffect(() => {
    if (coach.k !== "result" && coach.k !== "down" && coach.k !== "failed") return;
    reply.current?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
    if (coach.k === "result" && document.activeElement !== area.current) verdict.current?.focus({ preventScroll: true });
  }, [coach]);

  function settle() {
    clearTimeout(settled.current); setSettling(true);
    settled.current = setTimeout(() => setSettling(false), SETTLE_MS);
  }
  function write(next: string) {
    run.current++; stop.current?.();
    setText(next); drafts.set(draftKey, next); setProblem(null); send.clear();
  }
  function edited(next: string) {
    write(next);
    setCoach((c) => {
      if (!next.trim()) return { k: "idle" };
      if (c.k === "checking" || c.k === "result" || c.k === "failed") return { k: "stale" };
      return c;
    });
  }
  function toField() {
    requestAnimationFrame(() => {
      const el = area.current;
      if (!el) return;
      el.focus(); el.setSelectionRange(el.value.length, el.value.length);
    });
  }
  function valid() {
    const why = length === 0 ? "الرد فاضي. تكفي جملة قصيرة."
      : length > TEXT_MAX ? `الرد أطول من ${letters(TEXT_MAX)}. اختصره شوي.` : null;
    setProblem(why);
    if (why) toField();
    return !why;
  }
  async function review() {
    if (send.pending || !valid()) return;
    const mine = ++run.current, asked = text;
    send.clear(); settle(); setCoach((c) => ({ k: "checking", first: c.k === "idle" })); say("نراجع ردّك.");
    const r = await api.parent(p).analyse(asked).catch(() => ({ ok: false, error: "offline" }) as const);
    if (mine !== run.current) return;
    settle();
    if (r.ok) {
      setCoach({ k: "result", text: asked, a: r.value, still: calm() });
      say(r.value.category === "fine" ? "ما عندنا ملاحظة." : `${CATEGORY[r.value.category]}. فيه اقتراح تحت ردّك.`);
    } else {
      setCoach(r.error === "ai_unavailable" ? { k: "down" } : { k: "failed", code: r.error });
      say("");
    }
  }
  async function submit(e: React.MouseEvent) {
    /* The guard is for a second tap landing on a button that moved under the finger. A key press (detail 0) is always meant. */
    if (send.pending || (settling && e.detail > 0) || !valid()) return;
    run.current++;
    setCoach((c) => (c.k === "checking" ? { k: "skipped" } : c));
    const r = await send.run(text);
    if (r?.ok) drafts.set(draftKey, "");
  }
  function use(e: React.MouseEvent, alternative: string) {
    if (send.pending || (settling && e.detail > 0)) return;
    const original = text;
    slip.current = pick(words.current, area.current);
    write(alternative); setCoach({ k: "used", original }); settle(); toField();
  }
  function restore(original: string) {
    if (send.pending) return;
    write(original); setCoach({ k: "skipped" }); settle(); say("رجع كلامك."); toField();
  }

  const result = coach.k === "result" && coach.text === text ? coach.a : null;
  const still = coach.k === "result" && coach.still ? css.still : "";
  const other = send.pending ? css.off : "";
  const PRIMARY = "btn btn-primary", QUIET = "btn btn-quiet";

  /* Keyed so a button keeps its identity, and the keyboard focus on it, while the set around it changes. */
  const sendAs = (label: string, className: string) => (
    <ActionButton key="send" className={`${className} ${settling ? css.off : ""}`} aria-disabled={settling || undefined} pending={send.pending} pendingText="نرسله…" onClick={submit}>{label}</ActionButton>
  );
  const reviewAs = (label: string, className: string) => (
    <ActionButton key="review" className={`${className} ${other}`} pending={coach.k === "checking"} pendingText="نراجع ردّك…" onClick={review}>{label}</ActionButton>
  );
  const asIs = () => sendAs("أرسل ردّي مثل ما هو", QUIET);

  function actions(): React.ReactNode[] {
    if (result) {
      if (result.category === "fine" || !result.alternative) return [sendAs("أرسل الرد", PRIMARY)];
      const alternative = result.alternative;
      return [
        <button key="use" type="button" className={`${PRIMARY} ${settling ? css.off : other}`} aria-disabled={settling || undefined} onClick={(e) => use(e, alternative)}>أستخدم الاقتراح</button>,
        <div key="pair" className={css.pair}>
          <button type="button" className={`${QUIET} ${other}`} onClick={() => { if (!send.pending) toField(); }}>أعدّل ردّي</button>
          {asIs()}
        </div>,
      ];
    }
    switch (coach.k) {
      case "down": return [sendAs("أرسل الرد", PRIMARY), reviewAs("أجرّب المراجعة مرة ثانية", QUIET)];
      case "used": return [
        sendAs("أرسل الرد", PRIMARY),
        <button key="restore" type="button" className={`${QUIET} ${other}`} onClick={() => restore(coach.original)}>رجّع كلامي</button>,
      ];
      case "failed": return [reviewAs("راجعه مرة ثانية", PRIMARY), asIs()];
      case "idle": return [reviewAs("راجع ردّي", PRIMARY)];
      /* No send button appears under a finger that may still be tapping. */
      case "checking": return coach.first ? [reviewAs("راجع ردّي", PRIMARY)] : [reviewAs("راجع ردّي", PRIMARY), asIs()];
      default: return [reviewAs("راجع ردّي", PRIMARY), asIs()];
    }
  }

  return (
    <Sheet at={`letter:${coach.k}`} bar={bar} className={coach.k === "idle" ? "" : css.tall} foot={<div className={`panel-foot ${css.foot}`}>{actions()}</div>}>
      <StepHeading step="read" className={css.from}>رسالة من ليان</StepHeading>
      <p className={`${css.letter} ${css.band}`}>{m.text}</p>

      <div ref={reply} className={css.reply}>
        <label htmlFor="reply" className={css.label}>ردّك</label>
        <textarea
          id="reply" ref={area} className={`field ${css.area}`} rows={4} value={text} readOnly={send.pending}
          aria-invalid={problem ? true : undefined} aria-describedby={problem ? "reply-problem" : undefined}
          onChange={(e) => edited(e.target.value)}
        />
        {length > TEXT_MAX - 60 && (
          <p className={`${css.small} mt-1`}>{length > TEXT_MAX ? `زاد عن الحد بـ ${letters(length - TEXT_MAX)}` : length === TEXT_MAX ? "وصل الرد للحد" : `باقي ${letters(TEXT_MAX - length)}`}</p>
        )}
        <div className="mt-2"><ErrorNote id="reply-problem">{problem}</ErrorNote></div>
      </div>

      {result && result.category !== "fine" && (
        <section aria-labelledby="verdict" className={`${css.light} ${still}`}>
          <div>
            <h2 id="verdict" ref={verdict} tabIndex={-1}>{CATEGORY[result.category]}</h2>
            <p className="mt-1">{result.reason}</p>
          </div>
          {result.alternative && (
            <div className={css.suggest}>
              <h3>كذا ألطف</h3>
              <p ref={words}>{result.alternative}</p>
            </div>
          )}
          <p className={css.small}>تحليل تجريبي في هذا النموذج. هذا اقتراح، والقرار لك.</p>
        </section>
      )}
      {result?.category === "fine" && (
        <section aria-labelledby="verdict" className={`${css.light} ${still}`}>
          <div>
            <h2 id="verdict" ref={verdict} tabIndex={-1}>ما عندنا ملاحظة</h2>
            <p className="mt-1">{result.reason}</p>
          </div>
          <p className={css.small}>تحليل تجريبي في هذا النموذج.</p>
        </section>
      )}
      <div role="status" className={css.status}>
        {coach.k === "stale" && <p>عدّلت ردّك، فشلنا الملاحظة لأنها كانت على كلامك الأول.</p>}
        {coach.k === "used" && <p>حطينا الاقتراح في ردّك، وتقدر تعدّل عليه. ما يوصل لليان إلا إذا ضغطت «أرسل الرد».</p>}
        {coach.k === "down" && <p>الاقتراحات ما تشتغل الحين، وتقدر ترسل ردّك مثل ما هو.</p>}
      </div>
      <ErrorNote code={coach.k === "failed" ? coach.code : null} />
      <ErrorNote code={send.error} />
    </Sheet>
  );
}
