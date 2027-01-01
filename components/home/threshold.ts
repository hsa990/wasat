import { scene } from "@/components/scene/bus";

/** One warm sheet of light, kept on the body so it outlives the page the visitor walks out of. */
const IN = 420, OUT = 450, LONGEST = 1500, HURRY = 200;
let busy = false;

/**
 * Covers the change of page while someone walks through a door: light gathers, the page changes behind it, light clears.
 * Returns false when a walk is already under way. `done` runs once, when the cover is gone.
 */
export function walkThrough(href: string, go: () => void, done: () => void): boolean {
  if (busy) return false;
  busy = true;
  const light = document.createElement("div"), start = performance.now();
  light.setAttribute("aria-hidden", "true");
  light.style.cssText = `position:fixed;inset:0;z-index:40;pointer-events:none;opacity:0;background:${href === "/counsellor" ? "#FFF6E6" : "#FFE3A8"}`;
  document.body.append(light);
  light.animate([{ opacity: 0 }, { opacity: 1 }], { duration: IN - 120, delay: 120, easing: "ease-in", fill: "forwards" });

  let frame = 0, limit = 0, fading = false;
  const end = () => {
    if (!busy) return;
    busy = false; cancelAnimationFrame(frame); clearTimeout(limit); light.remove();
    removeEventListener("pagehide", end); removeEventListener("popstate", end); done();
  };
  const clear = (duration: number) => {
    if (fading) return;
    fading = true; cancelAnimationFrame(frame); clearTimeout(limit);
    light.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: "ease-out", fill: "forwards" });
    limit = window.setTimeout(end, duration);
  };
  const look = () => {
    const heading = location.pathname === href ? document.querySelector<HTMLElement>("main :is(h1, h2)") : null;
    if (!heading) { frame = requestAnimationFrame(look); return; }
    if (!heading.closest("main")!.contains(document.activeElement)) { if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    /* Two frames, so the new page and its picture have been drawn before they are shown. */
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => clear(OUT)); });
  };
  addEventListener("pagehide", end); addEventListener("popstate", end);
  limit = window.setTimeout(() => {
    if (href !== "/counsellor") scene.cut();
    go(); look();
    limit = window.setTimeout(() => clear(HURRY), LONGEST - HURRY - (performance.now() - start));
  }, IN);
  return true;
}
