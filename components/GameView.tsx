"use client";
import { useEffect, useRef, useState } from "react";
import { GameController, Hud } from "@/lib/game/controller";
import { getStick, getTable, rupiah, DIFFICULTIES, DifficultyKey } from "@/lib/catalog";
import { loadSettings } from "@/lib/settings";
import { post } from "@/lib/api";
import { groupOf } from "@/lib/game/rules";

const BALL_COLORS: Record<number, string> = { 1: "#f2c30f", 2: "#1d4ed8", 3: "#dc2626", 4: "#6d28d9", 5: "#f97316", 6: "#15803d", 7: "#7f1d1d", 8: "#0a0a0a" };
const Chip = ({ id }: { id: number }) => {
  const c = BALL_COLORS[id <= 8 ? id : id - 8];
  return <span className="grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold text-white ring-1 ring-white/30" style={{ background: id > 8 ? `linear-gradient(#f5f3ea 0 28%, ${c} 28% 72%, #f5f3ea 72%)` : c, color: id > 8 ? "#111" : "#fff" }}>{id}</span>;
};
const groupName = (g: string | null) => (g === "solid" ? "Penuh 1–7" : g === "stripe" ? "Strip 9–15" : "Terbuka");

interface Props { matchId: string; tableId: string; stickId: string; level: DifficultyKey; onExit: () => void; onAgain: (balance: number) => void }
interface Outcome { won: boolean; reward: number; balance: number; tooFast?: boolean; error?: string }

export default function GameView({ matchId, tableId, stickId, level, onExit, onAgain }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const game = useRef<GameController | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [power, setPower] = useState(0.6);
  const [out, setOut] = useState<Outcome | null>(null);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    const s = loadSettings();
    try {
      game.current = new GameController({
        container: box.current!, table: getTable(tableId), stick: getStick(stickId), level,
        showGuide: s.guide, pixelCap: s.quality === "low" ? 1 : 2, onHud: setHud,
        onFinish: async (winner) => {
          const r = await post<{ reward: number; balance: number; won: boolean; tooFast: boolean }>("/api/match/finish", { matchId, result: winner === 0 ? "WIN" : "LOSE" });
          if (r.ok) setOut({ won: winner === 0, reward: r.reward, balance: r.balance, tooFast: r.tooFast });
          else setOut({ won: winner === 0, reward: 0, balance: -1, error: r.error });
        },
      });
    } catch { setWebgl(false); }
    return () => { game.current?.dispose(); game.current = null; };
  }, [matchId, tableId, stickId, level]);

  useEffect(() => { game.current?.setPower(power); }, [power]);

  if (!webgl) return <div className="grid min-h-screen place-items-center p-6 text-center">Browser/perangkat ini tidak mendukung WebGL, jadi game 3D tidak bisa dijalankan.</div>;
  const mine = hud?.phase === "aiming" || hud?.phase === "placing";
  const placing = hud?.phase === "placing";
  const pocketedBy = (side: 0 | 1) => (hud && hud.groups[side] ? hud.pocketed.filter((id) => groupOf(id) === hud.groups[side]) : []);

  return (
    <div className="fixed inset-0 flex flex-col bg-ink-950 select-none">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 p-2 sm:p-3">
        <div className="flex w-full max-w-3xl items-stretch gap-2 text-xs sm:text-sm">
          {([0, 1] as const).map((side) => (
            <div key={side} className={`panel flex-1 px-3 py-2 ${hud?.turn === side && hud?.phase !== "ended" ? "!border-gold-400 shadow-[0_0_0_1px_#d4a937]" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{side === 0 ? "Kamu" : `AI ${level}`}</span>
                <span className="text-ash-400">{groupName(hud?.groups[side] ?? null)}</span>
              </div>
              <div className="mt-1 flex min-h-5 flex-wrap gap-1">{pocketedBy(side).map((id) => <Chip key={id} id={id} />)}</div>
            </div>
          ))}
        </div>
        <div role="status" className="max-w-xl rounded-lg bg-black/70 px-4 py-2 text-center text-xs text-ash-200 sm:text-sm">
          {placing ? "Ball-in-hand: sentuh/klik meja untuk menaruh bola putih, lepas untuk konfirmasi." : hud?.message}
        </div>
      </div>

      <div ref={box} className="min-h-0 flex-1" />

      <div className="z-10 border-t border-ink-600 bg-ink-950/95 p-2 sm:p-3">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 sm:gap-3">
          <button className="btn-dark !px-3 !py-2" onClick={() => { if (confirm("Keluar dari pertandingan? Kamu tidak mendapat hadiah.")) onExit(); }}>Keluar</button>
          <button className="btn-dark !px-3 !py-2" onClick={() => game.current?.toggleCamera()}>{hud?.mode === "top" ? "Kamera: Atas" : "Kamera: Belakang"}</button>
          <button className="btn-dark !px-3 !py-2" aria-label="Zoom keluar" onClick={() => game.current?.zoomBy(1.12)}>−</button>
          <button className="btn-dark !px-3 !py-2" aria-label="Zoom masuk" onClick={() => game.current?.zoomBy(0.89)}>+</button>
          <div className="ml-auto flex items-center gap-2">
            <button className="btn-dark !px-3 !py-2" aria-label="Putar bidik ke kiri" disabled={!mine || placing} onClick={() => game.current?.nudge(-0.006)}>↺</button>
            <button className="btn-dark !px-3 !py-2" aria-label="Putar bidik ke kanan" disabled={!mine || placing} onClick={() => game.current?.nudge(0.006)}>↻</button>
          </div>
          <div className="flex w-full items-center gap-3">
            <label htmlFor="pw" className="w-16 text-xs text-ash-300">Power {Math.round(power * 100)}%</label>
            <input id="pw" type="range" min={5} max={100} value={Math.round(power * 100)} onChange={(e) => setPower(Number(e.target.value) / 100)} disabled={!mine || placing}
              className="h-2 flex-1 appearance-none rounded-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-red-500 accent-white disabled:opacity-40" />
            <button className="btn-gold !px-6" disabled={hud?.phase !== "aiming"} onClick={() => game.current?.shoot()}>TEMBAK</button>
          </div>
        </div>
      </div>

      {out && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/80 p-4">
          <div className="panel w-full max-w-sm p-6 text-center">
            <h2 className={`font-display text-3xl ${out.won ? "text-gold-400" : "text-ash-200"}`}>{out.won ? "Kamu menang!" : "Kamu kalah"}</h2>
            {out.error ? <p className="mt-3 text-sm text-red-300">{out.error}</p> : out.won && out.reward > 0 ? <p className="mt-3 text-lg">Hadiah <b className="text-gold-300">{rupiah(out.reward)}</b> masuk ke saldo.</p>
              : out.tooFast ? <p className="mt-3 text-sm text-ash-300">Pertandingan terlalu singkat, hadiah tidak diberikan.</p> : <p className="mt-3 text-sm text-ash-300">Coba lagi — {DIFFICULTIES[level].desc.toLowerCase()} menunggu.</p>}
            {out.balance >= 0 && <p className="mt-1 text-sm text-ash-400">Saldo: {rupiah(out.balance)}</p>}
            <div className="mt-6 grid gap-2">
              <button className="btn-gold" onClick={() => onAgain(out.balance)}>Main lagi</button>
              <button className="btn-dark" onClick={onExit}>Kembali ke lobby</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
