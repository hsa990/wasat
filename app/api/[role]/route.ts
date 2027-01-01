import { ACTIONS, type Role } from "@/lib/contract";
import { getActor } from "@/lib/server/auth";
import { backend } from "@/lib/server/backend";

type Context = { params: Promise<{ role: string }> };
const no = (error: string, status: number) => Response.json({ ok: false, error }, { status, headers: { "cache-control": "no-store" } });
async function enter(request: Request, { params }: Context) {
  const { role } = await params; if (!Object.hasOwn(ACTIONS, role)) return no("not_found", 404);
  const actor = await getActor(request, role as Role);
  return actor && actor.role === role ? actor : no("forbidden", 401);
}
export async function GET(request: Request, context: Context) {
  const actor = await enter(request, context); if (actor instanceof Response) return actor;
  return Response.json({ ok: true, value: await backend.view(actor) }, { headers: { "cache-control": "no-store" } });
}
export async function POST(request: Request, context: Context) {
  const actor = await enter(request, context); if (actor instanceof Response) return actor;
  const action = ACTIONS[actor.role].safeParse(await request.json().catch(() => null)); if (!action.success) return no("invalid_input", 400);
  return Response.json(await backend.run(actor, action.data), { headers: { "cache-control": "no-store" } });
}
