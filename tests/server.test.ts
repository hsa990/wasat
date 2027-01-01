import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as analyse } from "@/app/api/analyse/route";
import { GET, POST } from "@/app/api/[role]/route";

const at = (path: string, body?: unknown) => new Request(`http://x/api/${path}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
const ctx = (path: string) => ({ params: Promise.resolve({ role: path.split("?")[0]! }) });
const see = async (path: string) => { const r = await GET(at(path), ctx(path)); return { status: r.status, ...(await r.json()) }; };
const act = async (path: string, body: unknown) => { const r = await POST(at(path, body), ctx(path)); return { status: r.status, ...(await r.json()) }; };
beforeEach(() => { delete (globalThis as { __wasat?: unknown }).__wasat; });
afterEach(() => { vi.unstubAllEnvs(); });

test("a message reaches the chosen parent only, and the reply comes back", async () => {
  const sent = await act("child", { type: "sendMessage", to: "mum", text: "اشتقت لك" });
  expect(sent).toMatchObject({ status: 200, ok: true, value: { status: "sent" } });
  expect((await see("parent?as=mum")).value.messages).toHaveLength(1);
  expect((await see("parent?as=dad")).value.messages).toHaveLength(0);
  expect((await act("parent?as=dad", { type: "sendReply", id: sent.value.id, text: "أهلاً" })).ok).toBe(false);
  await act("parent?as=mum", { type: "sendReply", id: sent.value.id, text: "وأنا بعد" });
  expect((await see("child")).value.messages[0].reply.text).toBe("وأنا بعد");
});
test("a worrying message is held, and only the counsellor sees the alert", async () => {
  expect((await act("child", { type: "sendMessage", to: "dad", text: "أنا خايفه منه ويضربني" })).value.status).toBe("held");
  expect((await see("parent?as=dad")).value.messages).toHaveLength(0);
  expect((await see("counsellor")).value.alerts).toHaveLength(1);
  expect((await see("child")).value).not.toHaveProperty("alerts");
});
test("another role's action, a wrong shape and an unknown role are refused", async () => {
  expect((await act("child", { type: "closeAlert", id: "a1", reason: "x" })).status).toBe(400);
  expect((await act("child", { type: "sendMessage", to: "mum", text: " " })).status).toBe(400);
  expect((await see("parent")).status).toBe(401);
  expect((await see("toString")).status).toBe(404);
});
test("without a real sign-in, the live site lets nobody in", async () => {
  vi.stubEnv("NODE_ENV", "production");
  expect((await see("counsellor")).status).toBe(401);
  expect((await act("child", { type: "sendMessage", to: "mum", text: "هلا" })).status).toBe(401);
});
test("reply help answers in the agreed shape", async () => {
  const ask = async (b: unknown) => { const r = await analyse(at("analyse", b)); return { status: r.status, ...(await r.json()) }; };
  expect(await ask({ text: "ليه ما قلتي لي من قبل؟" })).toMatchObject({ ok: true, value: { category: expect.any(String), reason: expect.any(String) } });
  expect((await ask({ text: "" })).status).toBe(400);
});
