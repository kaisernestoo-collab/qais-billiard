"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import TopBar from "./TopBar";
import ItemArt, { tierClass, tierLabel } from "./ItemArt";
import { ALL_ITEMS, ItemDef, ItemKind, rupiah } from "@/lib/catalog";
import { post } from "@/lib/api";

interface Props { mode: "shop" | "inventory"; username: string; balance: number; ownedIds: string[]; stickId: string; tableId: string }

export default function ItemGrid({ mode, username, balance: b0, ownedIds: o0, stickId: s0, tableId: t0 }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<ItemKind>("STICK");
  const [balance, setBalance] = useState(b0);
  const [owned, setOwned] = useState(new Set(o0));
  const [eq, setEq] = useState({ STICK: s0, TABLE: t0 });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const shop = mode === "shop";
  const items = ALL_ITEMS.filter((i) => i.kind === tab && (shop || owned.has(i.id)));

  async function buy(it: ItemDef) {
    setBusy(it.id); setNote(null);
    const r = await post<{ balance: number }>("/api/shop/buy", { itemId: it.id });
    setBusy(null);
    if (r.ok) { setBalance(r.balance); setOwned(new Set(owned).add(it.id)); setNote({ ok: true, text: `${it.name} dibeli dan masuk inventory.` }); router.refresh(); }
    else setNote({ ok: false, text: r.error || "Pembelian gagal." });
  }
  async function use(it: ItemDef) {
    setBusy(it.id); setNote(null);
    const r = await post("/api/inventory/use", { itemId: it.id });
    setBusy(null);
    if (r.ok) { setEq({ ...eq, [it.kind]: it.id }); setNote({ ok: true, text: `${it.name} sekarang digunakan.` }); router.refresh(); }
    else setNote({ ok: false, text: r.error || "Gagal menggunakan barang." });
  }

  return (
    <>
      <TopBar username={username} balance={balance} back="/lobby" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="font-display text-3xl text-white">{shop ? "Shop" : "Inventory"}</h1>
        <div className="mt-4 flex gap-2" role="tablist">
          {(["STICK", "TABLE"] as const).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`btn ${tab === k ? "bg-gold-500 text-ink-950" : "border border-ink-500 bg-ink-800 text-ash-200"}`}>
              {k === "STICK" ? "Stick billiard" : "Meja billiard"}
            </button>
          ))}
        </div>
        {note && <p role="status" className={`mt-4 rounded-lg border px-3 py-2 text-sm ${note.ok ? "border-gold-600/50 text-gold-300" : "border-red-500/40 text-red-300"}`}>{note.text}</p>}
        {!items.length && <p className="mt-10 text-ash-400">Belum ada barang di kategori ini. Beli dulu di Shop.</p>}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => {
            const has = owned.has(it.id), using = eq[it.kind] === it.id;
            return (
              <div key={it.id} className={`panel flex flex-col p-3 ${using && !shop ? "!border-gold-400" : ""}`}>
                <ItemArt item={it} />
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold leading-tight">{it.name}</div>
                  <span className={`shrink-0 rounded border px-1.5 text-[11px] ${tierClass(it.tier)}`}>{tierLabel(it.tier)}</span>
                </div>
                <div className="mt-1 text-sm text-gold-300">{it.price === 0 ? "Gratis" : rupiah(it.price)}</div>
                <div className="mt-3 grid gap-2">
                  {shop ? (
                    has ? <button className="btn-dark !py-2" disabled>Dimiliki</button>
                      : <button className="btn-gold !py-2" disabled={busy === it.id || balance < it.price} onClick={() => buy(it)}>{balance < it.price ? "Saldo kurang" : busy === it.id ? "Memproses…" : "BELI"}</button>
                  ) : (
                    using ? <button className="btn-dark !py-2" disabled>Digunakan</button>
                      : <button className="btn-gold !py-2" disabled={busy === it.id} onClick={() => use(it)}>USE</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </>
  );
}
