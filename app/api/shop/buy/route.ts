import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/auth";
import { getItem } from "@/lib/catalog";
import { buyItem } from "@/lib/store";

export const dynamic = "force-dynamic";
const schema = z.object({ itemId: z.string().min(1).max(40) });

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Permintaan tidak valid.");
  const def = getItem(parsed.data.itemId); // harga SELALU dari katalog server
  if (!def) return fail("Barang tidak ditemukan.", 404);
  try {
    const r = await buyItem(auth.user.id, def.id, def.price); // atomik di Redis
    if (r.code === -1) return fail("Kamu sudah memiliki barang ini.", 409);
    if (r.code === -2) return fail("Saldo tidak cukup.", 402);
    return ok({ balance: r.balance, itemId: def.id });
  } catch (e) {
    console.error(e);
    return fail("Pembelian gagal. Coba lagi.", 500);
  }
}
