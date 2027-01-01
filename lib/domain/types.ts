/** Shared contract between the screens and the server. Swap lib/domain/service.ts for real API calls; keep these shapes. */
export type ParentId = "mum" | "dad";
export type Actor = { role: "child" } | { role: "parent"; parent: ParentId } | { role: "counsellor" };

export type FeelingId = "happy" | "missing" | "worried" | "sad" | "angry" | "confused" | "loved" | "tired";

export type MessageStatus = "in_review" | "sent" | "read" | "replied" | "planned" | "held" | "cancelled";
export interface Reply { text: string; at: number }
export interface Message {
  id: string; to: ParentId; text: string; status: MessageStatus;
  createdAt: number; sentAt?: number; readAt?: number; reply?: Reply;
  /** Held messages only: when the counsellor closed the alert this message raised. */
  reviewedAt?: number;
  /** "time": the child asks for time together. The parent answers with a time (`slot`, status "planned") in place of words. */
  kind?: "time"; slot?: number;
}

export type RequestStatus = "new" | "in_review" | "scheduled" | "met" | "closed" | "cancelled";
export interface MeetingRequest {
  id: string; childName: string; note: string; status: RequestStatus;
  createdAt: number; slot?: number; followUp?: string; appointmentWasCancelled?: boolean;
}

export interface RiskAlert {
  id: string; childName: string; text: string; source: "message" | "request"; sourceId: string;
  createdAt: number; status: "open" | "closed"; reason?: string; closedAt?: number;
}

export type Category = "blame" | "interrogation" | "responsibility" | "messenger" | "badmouthing" | "fine";
export interface Analysis { category: Category; reason: string; alternative: string | null }

export interface DemoFlags { aiDown: boolean; offline: boolean }
export interface State {
  messages: Message[]; requests: MeetingRequest[]; alerts: RiskAlert[]; flags: DemoFlags; seq: number;
}

export type ErrorCode = "offline" | "forbidden" | "not_found" | "invalid_state" | "invalid_input" | "active_request" | "ai_unavailable";
export type Result<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };
