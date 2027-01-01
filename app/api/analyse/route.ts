import { AnalyseInput } from "@/lib/contract";
import { stripNames } from "@/lib/domain/analyse";
import { CHILD_NAME } from "@/lib/domain/service";
import { analyseReply } from "@/lib/server/analyse";

export async function POST(request: Request) {
  const input = AnalyseInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ ok: false, error: "invalid_input" }, { status: 400 });
  try { return Response.json({ ok: true, value: await analyseReply(stripNames(input.data.text, [CHILD_NAME])) }); }
  catch { return Response.json({ ok: false, error: "ai_unavailable" }, { status: 503 }); }
}
