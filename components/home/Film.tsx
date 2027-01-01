"use client";
import { useEffect, useRef } from "react";
import { motion, scene } from "@/components/scene/bus";
import css from "./home.module.css";

const LINES = [
  "أمه في بيت، وأبوه في بيت،\nوفي قلبه كلام ما قاله.",
  "في وَسَط، الطفل يختار شعوره.",
  "ويكلّم ماما أو بابا،\nوما يوصل لهم إلا اللي يرسله.",
  "ووَسَط يساعد الأهل يردّون بدون لوم.",
  "وإذا كتب الطفل إنه في خطر،\nيوصل تنبيه لمرشد أسري.",
];
/** [in from, in to, out from, out to] in film progress. The camera rests at 0, .25, .5 and 1, and visits both homes around .75. */
const WINDOWS = [[-2, -1, 0.04, 0.1], [0.13, 0.18, 0.3, 0.335], [0.4, 0.45, 0.575, 0.605], [0.635, 0.67, 0.73, 0.752], [0.765, 0.795, 0.865, 0.89], [0.915, 0.95, 1.02, 1.1]] as const;
/** With motion off: the still picture that stands behind each screen of words. */
const STILLS = [0, 0.25, 0.5, 0.75, 0.75, 1];
/** The film ends a little before its track does, so the last line can be read standing still. */
const FILM_END = 0.93;

const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Jumps without adding a #enter history entry: the app router cannot restore one, so Back from a door would land on nothing. */
function toDoors(e: React.MouseEvent) {
  const doors = document.getElementById("enter");
  if (!doors || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); doors.scrollIntoView(); doors.focus({ preventScroll: true });
}

export default function Film() {
  const track = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), skip = useRef<HTMLAnchorElement>(null);
  const cue = useRef<HTMLParagraphElement>(null), shade = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null), beats = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)"), question = document.getElementById("enter-title");
    let length = 1, screen = 1, shown = -1, last = 0, frame = 0;
    /* Where the page stood in the window it was last read in, so turning a phone keeps the place in the story. */
    let place = { y: 0, w: innerWidth, h: innerHeight };

    const measure = () => {
      if (!stage.current || !track.current) return false;
      screen = stage.current.offsetHeight / (calm.matches ? LINES.length + 1 : 1);
      length = Math.max(1, track.current.offsetHeight - screen);
      /* The word opens only as far as the screen has room for; offsets ignore its running animation. */
      const w = word.current, right = w?.firstElementChild as HTMLElement | null, left = w?.lastElementChild as HTMLElement | null;
      if (w && right && left) {
        const style = getComputedStyle(w), em = parseFloat(style.fontSize), rest = (parseFloat(style.getPropertyValue("--rest")) * em) / 2;
        const room = Math.min(stage.current.offsetWidth - (w.offsetLeft + right.offsetLeft + right.offsetWidth), w.offsetLeft + left.offsetLeft) - rest - 24;
        w.style.setProperty("--spread", String(Math.min(2.6, Math.max(0, (room * 2) / em))));
      }
      return true;
    };
    const paint = (p: number) => {
      /* A line is uncovered in the order it is read. Small screens and paused motion get a plain fade. */
      const uncover = wide.matches && !motion.isPaused();
      WINDOWS.forEach(([a, b, c, d], i) => {
        const el = beats.current[i], line = el?.lastElementChild as HTMLElement | null;
        if (!el || !line) return;
        const enter = ramp(a, b, p), leave = ramp(c, d, p), masked = uncover && enter > 0 && enter < 1;
        el.style.opacity = String((uncover && enter > 0 ? 1 : enter) * (1 - leave));
        if (i === 0) { el.style.visibility = leave >= 1 ? "hidden" : ""; el.style.transform = motion.isPaused() ? "" : `translate3d(0,${-32 * leave}px,0)`; return; }
        line.classList.toggle(css.uncover!, masked);
        if (masked) line.style.setProperty("--r", enter.toFixed(4));
      });
      word.current?.style.setProperty("--open", String(motion.isPaused() ? 0 : ramp(0, 0.1, p)));
      if (shade.current) shade.current.style.opacity = String(Math.max(0.01, ramp(0.05, 0.14, p) * (1 - ramp(1.02, 1.14, p))));
      if (cue.current) cue.current.style.opacity = String(1 - ramp(0.01, 0.05, p));
      /* On the question alone: set on the whole section, it would restyle all three doors on every frame. */
      question?.style.setProperty("--ask", String(ramp(0.88, 0.98, (p - 1) * 4)));
    };
    const tick = (now: number) => {
      frame = 0;
      const y = window.scrollY;
      if (innerWidth === place.w && Math.abs(innerHeight - place.h) <= 120) place = { y, w: innerWidth, h: innerHeight };
      /* At the gate the button would lead nowhere. */
      skip.current?.classList.toggle(css.gone!, y > length + screen * 0.45);
      if (calm.matches) {
        const i = Math.round(Math.min(1, y / length) * LINES.length);
        if (shade.current) shade.current.style.opacity = y > length + screen / 2 || i === 0 ? "0.01" : "1";
        scene.direct({ progress: y > length + screen / 2 ? 1.25 : STILLS[i]! });
        return;
      }
      const goal = y > length ? 1 + 0.25 * Math.min(1, (y - length) / screen) : Math.min(1, y / length / FILM_END);
      const dt = last ? Math.min(64, now - last) : 16;
      const next = shown < 0 || Math.abs(goal - shown) < 0.0004 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt / 130));
      if (next !== shown) { shown = next; paint(shown); }
      scene.direct({ progress: shown });
      last = now;
      if (shown !== goal) frame = requestAnimationFrame(tick); else last = 0;
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const reset = () => {
      const from = place, long = length, tall = screen;
      if (!measure()) return;
      /* A phone's address bar changes the height a little and is ignored. */
      if (from.w !== innerWidth || Math.abs(from.h - innerHeight) > 120) {
        place = { y: 0, w: innerWidth, h: innerHeight };
        if (shown >= 0 && from.y > 0) scrollTo({ top: from.y <= long ? (from.y / long) * length : length + ((from.y - long) / tall) * screen, behavior: "instant" });
      }
      shown = -1;
      if (calm.matches) {
        question?.style.removeProperty("--ask");
        for (const el of beats.current) { el?.removeAttribute("style"); el?.lastElementChild?.classList.remove(css.uncover!); }
      }
      wake();
    };

    /* Coming back from a page behind a door: the world is simply here again. */
    if (scene.get().shot !== "film") scene.cut();
    scene.direct({ shot: "film", beat: 0, target: null, feelings: [] });
    track.current!.dataset.live = "";
    reset();
    const sizes = new ResizeObserver(reset);
    sizes.observe(track.current!); sizes.observe(stage.current!);
    addEventListener("scroll", wake, { passive: true });
    calm.addEventListener("change", reset);
    const unpause = motion.subscribe(reset);
    return () => {
      cancelAnimationFrame(frame); sizes.disconnect(); unpause();
      removeEventListener("scroll", wake); calm.removeEventListener("change", reset);
    };
  }, []);

  return (
    <section ref={track} className={`${css.track} on-night`} aria-label="حكاية وَسَط">
      <a ref={skip} href="#enter" onClick={toDoors} className={`btn btn-quiet on-night ${css.skip}`}>ادخل التطبيق</a>
      <div ref={stage} className={css.stage}>
        <div ref={shade} className={css.shade} />
        <div className={`${css.beat} ${css.title}`} ref={(el) => { beats.current[0] = el; }}>
          <h1>
            <span className="sr-only">وَسَط</span>
            <span ref={word} aria-hidden className={css.word}>
              <span className={css.right} data-w="وَسَـ">وَسَـ</span><span className={css.glow} /><span className={css.kashida}><span className={css.spark} /></span><span className={css.left} data-w="ـط">ـط</span>
            </span>
          </h1>
          <p>مكان للطفل بين بيتين</p>
        </div>
        {LINES.map((line, i) => (
          <div key={i} className={`${css.beat} ${css.line}`} ref={(el) => { beats.current[i + 1] = el; }}>
            <p>{line}</p>
          </div>
        ))}
        <p ref={cue} className={css.cue}>انزل، والحكاية تمشي معك</p>
      </div>
    </section>
  );
}
