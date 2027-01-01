import { describe, expect, it } from "vitest";
import { isState } from "@/lib/domain/service";

const good = { seq: 3, flags: { aiDown: false, offline: false }, messages: [{ id: "m1" }], requests: [], alerts: [] };

describe("isState: only data the app can show is restored", () => {
  it("accepts a stored state", () => { expect(isState(good)).toBe(true); });
  it.each([
    ["null", null], ["a word", "x"], ["a list", []], ["an empty object", {}],
    ["no alerts", { ...good, alerts: undefined }], ["a message without an id", { ...good, messages: [{}] }],
    ["an empty place in a list", { ...good, requests: [null] }], ["no flags", { ...good, flags: null }], ["a broken counter", { ...good, seq: "3" }],
  ])("refuses %s", (_, v) => { expect(isState(v)).toBe(false); });
});
