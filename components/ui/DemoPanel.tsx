"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { scene } from "@/components/scene/bus";
import { api, useDemoFlags } from "@/lib/store/store";

const ROLES = [
  { href: "/child", label: "الطفل" },
  { href: "/parent", label: "الأم أو الأب" },
  { href: "/counsellor", label: "المرشد" },
];
/** The child's hidden screen must show nothing else, whichever way the screen announces it. */
const HIDE = "[html[data-hidden=true]_&]:hidden!";
/** In development Next.js puts its own badge in the same corner, so the button sits above it there. */
/** Short or zoomed windows: beside the motion button, clear of the sheet. */
const SHORT = { button: "[@media(max-height:520px)_and_(max-width:899px)]:top-4 [@media(max-height:520px)_and_(max-width:899px)]:end-[72px]", panel: "[@media(max-height:520px)]:max-h-[calc(100svh-80px)] [@media(max-height:520px)_and_(max-width:899px)]:top-[72px]" };
const CORNER = process.env.NODE_ENV === "development" ? { button: "wide:bottom-[72px]", panel: "wide:bottom-[136px]" } : { button: "wide:bottom-4", panel: "wide:bottom-20" };
const WAS_RESET = "wasat-was-reset";
const isStill = () => scene.get().shot === "still";

export default function DemoPanel() {
  const path = usePathname();
  const flags = useDemoFlags();
  const still = useSyncExternalStore(scene.subscribe, isStill, () => false);
  const panel = useRef<HTMLDivElement>(null);
  const ask = useRef<HTMLButtonElement>(null), yes = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [said, setSaid] = useState("");
  /* The reset reloads the page, so its confirmation is given on the other side. */
  useEffect(() => {
    try { if (!sessionStorage.getItem(WAS_RESET)) return; sessionStorage.removeItem(WAS_RESET); } catch { return; }
    panel.current?.showPopover(); ask.current?.focus(); setSaid("رجعت البيانات من البداية.");
  }, []);
  /* None on the home page: its doors already lead to every role. */
  if (still || path === "/") return null;

  const inHeader = path.startsWith("/counsellor") || path.startsWith("/live");
  const active = [flags.offline && "الاتصال مقطوع", flags.aiDown && "الاقتراحات متوقفة"].filter(Boolean).join("، ");
  const reset = () => { api.demo.reset(); try { sessionStorage.setItem(WAS_RESET, "1"); } catch { /* no confirmation then */ } };
  const settle = (next: boolean) => { setConfirming(next); requestAnimationFrame(() => (next ? yes : ask).current?.focus()); };

  return (
    <div data-demo-tools className={`on-night ${HIDE}`}>
      <button type="button" popoverTarget="demo-tools" aria-label={active ? `أدوات العرض، ${active}` : "أدوات العرض"} title="أدوات العرض"
        className={`fixed end-4 z-30 grid size-[48px] place-items-center rounded-2xl border-2 border-[#a99fd0] bg-night text-paper transition-colors duration-150 hover:bg-night-2 focus-visible:rounded-2xl ${inHeader ? "top-2" : `top-[72px] wide:top-auto ${CORNER.button} ${SHORT.button}`}`}>
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h8M18 7h2M4 17h2M12 17h8" /><circle cx="15" cy="7" r="2.800" /><circle cx="9" cy="17" r="2.800" /></svg>
        {active ? <span aria-hidden className="absolute -end-0.5 -top-0.5 size-4 rounded-full border-2 border-night bg-amber" /> : null}
      </button>

      <div ref={panel} id="demo-tools" popover="auto" role="dialog" aria-label="أدوات العرض" onToggle={(e) => { if (e.newState === "closed") { setConfirming(false); setSaid(""); } }}
        className={`fixed inset-auto end-4 m-0 max-h-[calc(100svh-150px)] w-[min(20rem,calc(100vw-32px))] overflow-y-auto overscroll-contain rounded-2xl border-2 border-dashed border-[#a99fd0] bg-night p-5 text-paper ${HIDE} ${inHeader ? "top-[68px]" : `top-[128px] wide:top-auto ${CORNER.panel} ${SHORT.panel}`}`}>
        <h2 className="text-[1.125rem]">أدوات العرض</h2>
        <p className="text-[0.9375rem]">بيانات خيالية بالكامل</p>

        <nav aria-label="الواجهات" className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
          {ROLES.map((r) => (
            <Link key={r.href} href={r.href} aria-current={path.startsWith(r.href) ? "page" : undefined} onClick={() => panel.current?.hidePopover()}
              className="grid min-h-12 place-items-center rounded-xl border-2 border-[#a99fd0] px-1 text-center text-[0.9375rem] font-medium text-paper no-underline transition-colors duration-150 hover:bg-night-2 aria-[current=page]:border-paper aria-[current=page]:bg-paper aria-[current=page]:text-ink">{r.label}</Link>
          ))}
        </nav>

        <div className="mt-3 grid">
          <Switch label="إيقاف الاقتراحات الذكية" checked={flags.aiDown} onChange={(v) => api.demo.setFlags({ aiDown: v })} />
          <Switch label="قطع الاتصال" checked={flags.offline} onChange={(v) => api.demo.setFlags({ offline: v })} />
        </div>

        {confirming ? (
          <div className="mt-3">
            <p id="reset-warning" className="text-[0.9375rem]">تنمسح الرسائل والطلبات والمسودات ورمز الصور، وترجع البيانات من البداية.</p>
            <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
              <button ref={yes} type="button" aria-describedby="reset-warning" className="btn btn-primary px-3" onClick={reset}>أرجّعها</button>
              <button type="button" className="btn btn-quiet px-3" onClick={() => settle(false)}>تراجع</button>
            </div>
          </div>
        ) : <button ref={ask} type="button" className="btn btn-quiet mt-3 w-full" onClick={() => { setSaid(""); settle(true); }}>أرجّع البيانات من البداية</button>}
        <p role="status" className="mt-2 text-[0.9375rem] empty:mt-0">{said}</p>
      </div>
    </div>
  );
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      <span className="min-w-0">{label}</span>
      <span className="relative inline-grid shrink-0">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)}
          className="peer h-7 w-12 cursor-pointer appearance-none rounded-full border-2 border-[#a99fd0] bg-night transition-colors duration-150 checked:border-amber checked:bg-amber focus-visible:rounded-full forced-colors:forced-color-adjust-none forced-colors:border-[ButtonText] forced-colors:bg-[Canvas] forced-colors:checked:bg-[Highlight]" />
        <span aria-hidden className="pointer-events-none absolute start-1.5 top-1.5 size-4 rounded-full bg-paper transition-transform duration-150 peer-checked:-translate-x-5 peer-checked:bg-amber-ink forced-colors:forced-color-adjust-none forced-colors:bg-[ButtonText] forced-colors:peer-checked:bg-[HighlightText]" />
      </span>
    </label>
  );
}
