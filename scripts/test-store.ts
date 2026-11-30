// Uji integrasi lapisan data (store.ts + skrip Lua) terhadap server Redis REST tiruan atau Upstash asli.
import { registerUser, getAuthByEmail, getUserById, buyItem, equipItem, ownedIds, startMatch, finishMatch } from "../lib/store";
import { getItem } from "../lib/catalog";
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) { console.error("GAGAL:", m, "->", a, "!=", b); process.exit(1); } console.log("ok  ", m); };

async function main() {
  const r1 = await registerUser("Budi", "budi@x.com", "HASH");
  eq(!!r1.id && !r1.error, true, "register berhasil");
  eq((await registerUser("Lain", "budi@x.com", "H")).error, "EMAIL", "email ganda ditolak");
  eq((await registerUser("BUDI", "b2@x.com", "H")).error, "NAME", "nama ganda (beda huruf besar) ditolak");
  const id = r1.id!;
  eq((await getAuthByEmail("budi@x.com"))?.id, id, "cari akun via email");
  let u = (await getUserById(id))!;
  eq([u.profile.username, u.profile.balance, u.profile.equippedStickId, u.profile.equippedTableId], ["Budi", 1000, "stick-01", "table-01"], "profil awal");
  eq((await ownedIds(id)).sort(), ["stick-01", "table-01"], "inventory awal");

  const s2 = getItem("stick-02")!;
  eq(await buyItem(id, s2.id, s2.price), { code: 0, balance: 900 }, "beli stick Rp100 -> saldo 900");
  eq((await buyItem(id, s2.id, s2.price)).code, -1, "beli ulang ditolak");
  eq((await buyItem(id, "table-10", 150000)).code, -2, "saldo kurang ditolak");
  eq((await getUserById(id))!.profile.balance, 900, "saldo tidak berubah setelah gagal");
  // balapan: 5 pembelian paralel barang yang sama -> hanya 1 berhasil
  const s3 = getItem("stick-03")!;
  const par = await Promise.all([1, 2, 3, 4, 5].map(() => buyItem(id, s3.id, s3.price)));
  eq(par.filter((p) => p.code === 0).length, 1, "pembelian paralel: hanya satu sukses");
  eq((await getUserById(id))!.profile.balance, 780, "saldo = 900 - 120");

  eq(await equipItem(id, "STICK", "stick-02"), true, "USE stick yang dimiliki");
  eq(await equipItem(id, "STICK", "stick-30"), false, "USE stick yang belum dimiliki ditolak");
  eq((await getUserById(id))!.profile.equippedStickId, "stick-02", "stick terpakai tersimpan");

  const m = await startMatch((await getUserById(id))!, "LOW");
  eq([m.stickId, m.tableId], ["stick-02", "table-01"], "match memakai stick/meja terpakai");
  eq((await finishMatch(id, m.matchId, "WIN")).tooFast, true, "menang < 20 detik: tanpa hadiah"); // klaim ini sudah menutup match
  eq((await finishMatch(id, m.matchId, "WIN")).code, -1, "klaim kedua ditolak");
  eq((await getUserById(id))!.profile.balance, 780, "saldo tetap setelah klaim terlalu cepat");

  const m2 = await startMatch((await getUserById(id))!, "HIGH");
  const { redis } = await import("../lib/store");
  await redis().hset(`match:${m2.matchId}`, { startedAt: String(Date.now() - 60000) });
  const fin = await Promise.all([1, 2, 3].map(() => finishMatch(id, m2.matchId, "WIN")));
  eq(fin.filter((f) => f.code === 0).length, 1, "klaim paralel: hanya satu yang dapat hadiah");
  eq((await getUserById(id))!.profile.balance, 780 + 782, "saldo + hadiah HIGH Rp782");
  const m3 = await startMatch((await getUserById(id))!, "MEDIUM");
  eq((await finishMatch("orang-lain", m3.matchId, "WIN")).code, -3, "match milik orang lain ditolak");
  eq((await finishMatch(id, m3.matchId, "LOSE")).reward, 0, "kalah: tanpa hadiah");
  const m4 = await startMatch((await getUserById(id))!, "LOW"); await startMatch((await getUserById(id))!, "LOW");
  eq((await finishMatch(id, m4.matchId, "WIN")).code, -1, "match lama otomatis ABANDONED");
  console.log("SEMUA UJI LULUS");
}
main().catch((e) => { console.error(e); process.exit(1); });
