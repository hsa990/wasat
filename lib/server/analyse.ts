import { analyse } from "@/lib/domain/analyse";
import type { Analysis } from "@/lib/domain/types";

/**
 * AI: put the model call here. `text` is the parent's reply with the child's name already taken out. Return the category, the reason and the
 * alternative in Saudi Arabic. Throw if the model fails: the parent is then told that suggestions are off, and can still send the reply.
 * Read the key from process.env.ANTHROPIC_API_KEY, and add a limit per person before turning it on, because this address is public.
 */
export async function analyseReply(text: string): Promise<Analysis> {
  return analyse(text);
}
