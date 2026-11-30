"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import TopBar from "./TopBar";
import GameView from "./GameView";
import ItemArt, { tierClass, tierLabel } from "./ItemArt";
import { DIFFICULTIES, DifficultyKey, TABLES, rupiah } from "@/lib/catalog";
import { post } from "@/lib/api";

interface Props { username: string; balance: number; ownedTableIds: string[]; equippedTableId: string }
interface Started { matchId: string; tableId: string; stickId: string }

export default function PlayFlow({ username, balance: b0, ownedTableIds, equippedTableId }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<"level" | "table" | "game">("level");
  const [level, setLevel] = useState<DifficultyKey>("LOW");
  const [table, setTable] = useState(equippedTableId);
  const [balance, setBalance] = useState(b0);
  const [match, setMatch] = useState<Started | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const owned = TABLES.filter((t) => ownedTableIds.includes(t.id));

  async function start() {
    setBusy(true); setErr("");
    if (table !== equippedTableId) {
      const u = await post("/api/inventory/use", { itemId: table });
      if (!u.ok) { setErr(u.error || "Gagal memilih meja."); setBusy(false); return; }
    }
    const r = await post<Started>("/api/match/start", { difficulty: level });
    setBusy(false);
    if (!r.ok) { setErr(r.error || "Gagal memulai pertandingan."); return; }
    setMatch({ matchId: r.matchId, tableId: r.tableId, stickId: r.stickId }); setStep("game");
  }

  if (step === "game" && match) {
    return <GameView matchId={match.matchId} tableId={match.tableId} stickId={match.stickId} level={level}
      onExit={() => { router.replace("/lobby"); router.refresh(); }} onAgain={(bal) => { if (bal >= 0) setBalance(bal); setMatch(null); setStep("level"); router.refresh(); }} />;
  }

  return (
    <>
      <TopBar username={username} balance={balance} back={step === "table" ? undefined : "/lobby"} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        {step === "level" ? (
          <>
            <h1 className="font-display text-3xl text-white">Pilih lawan</h1>
            <p className="mt-1 text-sm text-ash-400">Semakin sulit lawannya, semakin akurat bidikannya.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((k) => (
                <button key={k} onClick={() => { setLevel(k); setStep("table"); }} className="panel p-6 text-left transition hover:border-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
                  <div className="font-display text-2xl text-gold-400">{DIFFICULTIES[k].label}</div>
                  <div className="mt-1 text-sm text-ash-300">{DIFFICULTIES[k].desc}</div>
                  <div className="mt-6 text-xs text-ash-400">Hadiah menang</div>
                  <div className="text-xl font-semibold text-white">{rupiah(DIFFICULTIES[k].reward)}</div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <button className="btn-dark mb-4 !px-3 !py-2" onClick={() => setStep("level")}>← Back</button>
            <h1 className="font-display text-3xl text-white">Pilih meja</h1>
            <p className="mt-1 text-sm text-ash-400">Lawan {DIFFICULTIES[level].label} · hadiah {rupiah(DIFFICULTIES[level].reward)}</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {owned.map((t) => (
                <button key={t.id} onClick={() => setTable(t.id)} aria-pressed={table === t.id}
                  className={`panel p-3 text-left transition ${table === t.id ? "!border-gold-400 shadow-[0_0_0_1px_#d4a937]" : "hover:border-ink-500"}`}>
                  <ItemArt item={t} />
                  <div className="mt-2 text-sm font-semibold">{t.name}</div>
                  <span className={`mt-1 inline-block rounded border px-1.5 text-[11px] ${tierClass(t.tier)}`}>{tierLabel(t.tier)}</span>
                </button>
              ))}
            </div>
            {err && <p role="alert" className="mt-4 text-sm text-red-300">{err}</p>}
            <button className="btn-gold mt-6 w-full sm:w-auto sm:px-10" disabled={busy} onClick={start}>{busy ? "Menyiapkan…" : "Mulai main"}</button>
          </>
        )}
      </main>
    </>
  );
}
