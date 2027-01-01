import { z } from "zod";
import type { MeetingRequest, Message, Result, RiskAlert } from "@/lib/domain/types";

/**
 * What the screens send to the server, and what they get back. Screens import only the types from here.
 *   GET  /api/child   /api/parent?as=mum|dad   /api/counsellor   -> Result<view>    what this role may see (ChildView, ParentView, CounsellorView)
 *   POST to the same address with one Action                      -> Result<item>    the changed item
 *   POST /api/analyse { text }                                    -> Result<Analysis>
 */
const id = z.string().min(1).max(64), text = z.string().trim().min(1).max(400), slot = z.number().int().positive();
export const ChildAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("sendMessage"), to: z.enum(["mum", "dad"]), text, kind: z.literal("time").optional() }),
  z.object({ type: z.literal("cancelTime"), id }),
  z.object({ type: z.literal("requestMeeting"), note: z.string().trim().max(400) }),
  z.object({ type: z.literal("cancelRequest"), id }),
]);
export const ParentAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("markRead"), id }),
  z.object({ type: z.literal("sendReply"), id, text }),
  z.object({ type: z.literal("planTime"), id, slot }),
]);
export const CounsellorAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("updateRequest"), id, act: z.discriminatedUnion("type", [
    z.object({ type: z.literal("review") }), z.object({ type: z.literal("schedule"), slot }), z.object({ type: z.literal("cancelAppointment") }),
    z.object({ type: z.literal("met") }), z.object({ type: z.literal("close"), followUp: z.string().max(2000) }),
  ]) }),
  z.object({ type: z.literal("closeAlert"), id, reason: z.string().trim().min(1).max(2000) }),
]);
export const ACTIONS = { child: ChildAction, parent: ParentAction, counsellor: CounsellorAction } as const;
export type Role = keyof typeof ACTIONS;
export type ChildAction = z.infer<typeof ChildAction>;
export type ParentAction = z.infer<typeof ParentAction>;
export type CounsellorAction = z.infer<typeof CounsellorAction>;
export type Action = ChildAction | ParentAction | CounsellorAction;
export type Changed = Message | MeetingRequest | RiskAlert | { request: MeetingRequest; risk: boolean };
export type Answer = Result<Changed>;
export const AnalyseInput = z.object({ text });
