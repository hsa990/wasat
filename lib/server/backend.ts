import type { Action, Answer } from "@/lib/contract";
import type { ChildView, CounsellorView, ParentView } from "@/lib/domain/service";
import type { Actor } from "@/lib/domain/types";
import { memory } from "./memory";

export interface Backend {
  /** Only what this person may see. */
  view(actor: Actor): Promise<ChildView | ParentView | CounsellorView>;
  /** Does one thing for this person, or says why not. Input is already checked for shape, not for permission. */
  run(actor: Actor, action: Action): Promise<Answer>;
}
/**
 * BACKEND: put the database version here. `memory` follows every rule of the team plan (lib/domain/service.ts), but forgets everything
 * when the server restarts, so it is for development and tests only.
 */
export const backend: Backend = memory;
