import type { Action, Role } from "@/lib/contract";
import type { ChildView, CounsellorView, ParentView } from "@/lib/domain/service";
import type { Analysis, ParentId, Result } from "@/lib/domain/types";

/** The screens' side of the server (lib/contract.ts). Used in place of the demo data when NEXT_PUBLIC_DATA=server. */
const EVERY = 2000;
const address = (role: Role, parent?: ParentId) => `/api/${role}${parent ? `?as=${parent}` : ""}`;
async function ask<T>(url: string, body?: unknown): Promise<Result<T>> {
  try {
    const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const out = (await r.json()) as Result<T>; return typeof out?.ok === "boolean" ? out : { ok: false, error: "offline" };
  } catch { return { ok: false, error: "offline" }; }
}
export const askAnalysis = (text: string) => ask<Analysis>("/api/analyse", { text });

let offline = false; const online = new Set<() => void>();
const reach = (ok: boolean) => { if (offline === ok) { offline = !ok; online.forEach((l) => l()); } };
export const connection = { subscribe: (l: () => void) => { online.add(l); return () => { online.delete(l); }; }, get: () => offline };

/** One role's view, asked for again every two seconds while a screen shows it. */
function view<V>(url: string, empty: V) {
  let now = empty, seen = "", timer: ReturnType<typeof setInterval> | undefined, turn = 0; const listeners = new Set<() => void>();
  const refresh = async () => {
    const mine = ++turn, r = await ask<V>(url); if (mine !== turn) return;
    reach(r.ok || r.error !== "offline"); if (!r.ok) return;
    const text = JSON.stringify(r.value); if (text !== seen) { seen = text; now = r.value; listeners.forEach((l) => l()); }
  };
  return {
    get: () => now, empty: () => empty, refresh,
    subscribe: (l: () => void) => {
      listeners.add(l); if (listeners.size === 1) { void refresh(); timer = setInterval(() => { if (!document.hidden) void refresh(); }, EVERY); }
      return () => { listeners.delete(l); if (!listeners.size) clearInterval(timer); };
    },
  };
}
const NONE: never[] = [];
export const views = {
  child: view<ChildView>(address("child"), { messages: NONE, requests: NONE }),
  mum: view<ParentView>(address("parent", "mum"), { messages: NONE }),
  dad: view<ParentView>(address("parent", "dad"), { messages: NONE }),
  counsellor: view<CounsellorView>(address("counsellor"), { requests: NONE, alerts: NONE }),
};
export async function send<T>(who: keyof typeof views, action: Action): Promise<Result<T>> {
  const parent = who === "mum" || who === "dad" ? who : undefined;
  const r = await ask<T>(address(parent ? "parent" : (who as Role), parent), action); await views[who].refresh(); return r;
}
