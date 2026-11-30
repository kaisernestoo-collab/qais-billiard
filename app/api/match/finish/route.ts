import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/auth";
import { finishMatch } from "@/lib/store";

export const dynamic = "force-dynamic";
const schema = z.object({ matchId: z.string().min(1).max(60), result: z.enum(["WIN", "LOSE"]) });

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Permintaan tidak valid.");
  try {
    const r = await finishMatch(auth.user.id, parsed.data.matchId, parsed.data.result);
    if (r.code === -3) return fail("Pertandingan tidak ditemukan.", 404);
    if (r.code === -1) return fail("Pertandingan ini sudah diselesaikan.", 409);
    return ok({ reward: r.reward, balance: r.balance, won: r.won, tooFast: r.tooFast });
  } catch (e) {
    console.error(e);
    return fail("Gagal menyimpan hasil.", 500);
  }
}
