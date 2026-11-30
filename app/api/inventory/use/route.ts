import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/auth";
import { getItem } from "@/lib/catalog";
import { equipItem } from "@/lib/store";

export const dynamic = "force-dynamic";
const schema = z.object({ itemId: z.string().min(1).max(40) });

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Permintaan tidak valid.");
  const def = getItem(parsed.data.itemId);
  if (!def) return fail("Barang tidak ditemukan.", 404);
  if (!(await equipItem(auth.user.id, def.kind, def.id))) return fail("Kamu belum memiliki barang ini.", 403);
  return ok({ itemId: def.id, kind: def.kind });
}
