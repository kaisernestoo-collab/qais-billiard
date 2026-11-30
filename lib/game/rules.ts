// Aturan 8-ball (disederhanakan tetapi lengkap: grup, foul, ball-in-hand, bola 8).
import { ShotEvents } from "./physics";

export type Group = "solid" | "stripe";
export type Side = 0 | 1; // 0 = pemain, 1 = AI
export interface RuleState {
  turn: Side;
  groups: [Group | null, Group | null];
  ballInHand: boolean;
  breakShot: boolean;
  winner: Side | null;
}
export const initialRules = (): RuleState => ({ turn: 0, groups: [null, null], ballInHand: false, breakShot: true, winner: null });

export const groupOf = (id: number): Group | "eight" | "cue" =>
  id === 0 ? "cue" : id === 8 ? "eight" : id < 8 ? "solid" : "stripe";

export interface Resolution { state: RuleState; message: string; foul: boolean; respot8: boolean; cueScratched: boolean }

/** Evaluasi satu tembakan. `activeBefore` = id bola yang masih di meja sebelum tembakan. */
export function resolveShot(prev: RuleState, ev: ShotEvents, activeBefore: number[], names: [string, string] = ["Kamu", "Lawan"]): Resolution {
  const me = prev.turn;
  const next: RuleState = { ...prev, groups: [...prev.groups] as [Group | null, Group | null], breakShot: false };
  const myGroup = prev.groups[me];
  const mineBefore = myGroup ? activeBefore.filter((id) => groupOf(id) === myGroup) : [];
  const onEight = !!myGroup && mineBefore.length === 0;
  const cueScratched = ev.pocketed.includes(0);
  const eightIn = ev.pocketed.includes(8);
  const objects = ev.pocketed.filter((id) => id !== 0 && id !== 8);
  const who = names[me];

  let foulReason = "";
  if (ev.firstHit === null) foulReason = "bola putih tidak mengenai bola apa pun";
  else if (!myGroup) { if (ev.firstHit === 8) foulReason = "bola 8 disentuh lebih dulu"; }
  else if (onEight) { if (ev.firstHit !== 8) foulReason = "harus mengenai bola 8 lebih dulu"; }
  else if (groupOf(ev.firstHit) !== myGroup) foulReason = "mengenai bola yang salah lebih dulu";
  if (!foulReason && cueScratched) foulReason = "bola putih masuk lubang";
  if (!foulReason && ev.pocketed.length === 0 && !ev.rail) foulReason = "tidak ada bola menyentuh bantalan";
  const foul = foulReason !== "";

  // bola 8
  let respot8 = false;
  if (eightIn) {
    if (prev.breakShot) respot8 = true; // 8 masuk saat break: dikembalikan ke meja
    else {
      next.winner = onEight && !foul ? me : ((1 - me) as Side);
      const msg = next.winner === me ? `${who} memasukkan bola 8 dan menang!` : `${who} kalah: bola 8 masuk ${onEight ? `(${foulReason})` : "terlalu awal"}.`;
      return { state: next, message: msg, foul, respot8: false, cueScratched };
    }
  }

  // penentuan grup (meja terbuka)
  if (!myGroup && !foul && !prev.breakShot && objects.length > 0) {
    const g = groupOf(objects[0]) as Group;
    next.groups[me] = g; next.groups[(1 - me) as Side] = g === "solid" ? "stripe" : "solid";
  }
  const mg = next.groups[me];
  const scored = mg ? objects.some((id) => groupOf(id) === mg) : objects.length > 0;

  if (foul) {
    next.turn = (1 - me) as Side; next.ballInHand = true;
    return { state: next, message: `Foul! ${who}: ${foulReason}. ${names[next.turn]} bebas menaruh bola putih.`, foul, respot8, cueScratched };
  }
  next.ballInHand = false;
  if (scored) {
    const tag = !myGroup && mg ? ` (${mg === "solid" ? "bola penuh" : "bola strip"})` : "";
    return { state: next, message: `${who} memasukkan bola${tag} dan lanjut.`, foul, respot8, cueScratched };
  }
  next.turn = (1 - me) as Side;
  return { state: next, message: `Giliran ${names[next.turn]}.`, foul, respot8, cueScratched };
}
