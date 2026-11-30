"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "./Logo";
import { post } from "@/lib/api";
import { rupiah } from "@/lib/catalog";
import { Settings, loadSettings, saveSettings, defaultSettings } from "@/lib/settings";

export default function TopBar({ username, balance, back }: { username: string; balance: number; back?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Settings>(defaultSettings);
  useEffect(() => setS(loadSettings()), []);
  const upd = (p: Partial<Settings>) => { const n = { ...s, ...p }; setS(n); saveSettings(n); };
  async function logout() { await post("/api/auth/logout"); router.replace("/login"); router.refresh(); }
  return (
    <header className="sticky top-0 z-20 border-b border-ink-600 bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        {back ? <Link href={back} className="btn-dark !px-3 !py-2" aria-label="Kembali">←</Link> : null}
        <Link href="/lobby" aria-label="Lobby"><Logo /></Link>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="rounded-lg border border-gold-600/50 bg-ink-900 px-3 py-2 text-sm font-semibold text-gold-300" title="Saldo">{rupiah(balance)}</div>
          <div className="hidden text-sm text-ash-300 sm:block">{username}</div>
          <button className="btn-dark !px-3 !py-2" onClick={() => setOpen(true)} aria-label="Pengaturan">⚙</button>
          <button className="btn-dark !px-3 !py-2" onClick={logout}>Logout</button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div className="panel w-full max-w-sm p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Pengaturan">
            <h2 className="font-display text-xl text-gold-400">Pengaturan</h2>
            <p className="mt-1 text-xs text-ash-400">Disimpan di perangkat ini saja.</p>
            <div className="mt-5 space-y-4 text-sm">
              <label className="flex items-center justify-between gap-4">
                <span>Kualitas grafis</span>
                <select className="field !w-auto !py-2" value={s.quality} onChange={(e) => upd({ quality: e.target.value as Settings["quality"] })}>
                  <option value="high">Tinggi</option><option value="low">Hemat baterai</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-4">
                <span>Garis bidik</span>
                <input type="checkbox" className="h-5 w-5 accent-[#d4a937]" checked={s.guide} onChange={(e) => upd({ guide: e.target.checked })} />
              </label>
            </div>
            <button className="btn-gold mt-6 w-full" onClick={() => setOpen(false)}>Selesai</button>
          </div>
        </div>
      )}
    </header>
  );
}
