import type { Role } from "@/lib/contract";
import type { Actor } from "@/lib/domain/types";

/**
 * BACKEND: who is signed in? Replace the body with the real sign-in (the plan is Supabase) and take the role from the account, never from the address.
 * Until then only a local development server answers, and it believes the address. The live site lets nobody in.
 */
export async function getActor(request: Request, role: Role): Promise<Actor | null> {
  if (process.env.NODE_ENV === "production") return null;
  if (role !== "parent") return { role };
  const as = new URL(request.url).searchParams.get("as");
  return as === "mum" || as === "dad" ? { role, parent: as } : null;
}
