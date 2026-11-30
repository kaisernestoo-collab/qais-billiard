// Uji headless: AI vs AI, memastikan fisika + aturan + AI selesai tanpa macet.
import { Ball, anyMoving, newEvents, rackBalls, stepPhysics, STEP, L, R, isFree, HL, HW } from "../lib/game/physics";
import { initialRules, resolveShot } from "../lib/game/rules";
import { chooseCuePlacement, chooseShot, Level } from "../lib/game/ai";

function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function play(seed: number, lv: [Level, Level]) {
  const rng = mulberry(seed);
  const balls: Ball[] = rackBalls(rng);
  let st = initialRules();
  let shots = 0, fouls = 0, pocketsTotal = 0;
  while (st.winner === null && shots < 300) {
    const cue = balls.find((b) => b.id === 0)!;
    const level = lv[st.turn];
    if (!cue.active) { cue.active = true; cue.x = -L / 4; cue.z = 0; }
    if (st.ballInHand) { const p = chooseCuePlacement(balls, st.groups[st.turn], level, rng); if (!isFree(balls, p.x, p.z)) throw new Error("posisi tidak valid"); cue.x = p.x; cue.z = p.z; }
    const { angle, speed } = chooseShot(balls, st.groups[st.turn], level, st.breakShot, rng);
    cue.vx = Math.cos(angle) * speed; cue.vz = Math.sin(angle) * speed;
    const before = balls.filter((b) => b.active).map((b) => b.id);
    const ev = newEvents();
    let steps = 0;
    do { stepPhysics(balls, ev); steps++; } while (anyMoving(balls) && steps < 360 * 60);
    if (steps >= 360 * 60) throw new Error("bola tidak berhenti");
    for (const b of balls) if (b.active && (Math.abs(b.x) > HL || Math.abs(b.z) > HW || Number.isNaN(b.x))) throw new Error("bola keluar meja");
    const res = resolveShot(st, ev, before);
    if (res.respot8) { const e = balls.find((b) => b.id === 8)!; e.active = true; e.x = L / 4; e.z = 0; }
    if (res.foul) fouls++;
    pocketsTotal += ev.pocketed.length;
    st = res.state; shots++;
  }
  return { shots, fouls, pocketsTotal, winner: st.winner };
}

const matchups: [Level, Level][] = [["HIGH", "LOW"], ["LOW", "HIGH"], ["HIGH", "HIGH"], ["MEDIUM", "LOW"], ["LOW", "LOW"]];
const wins: Record<string, number[]> = {};
for (const m of matchups) {
  const key = m.join("-v-"); wins[key] = [0, 0, 0]; let totalShots = 0, tot = 0;
  for (let s = 1; s <= 60; s++) { const r = play(s * 7919, m); tot++; totalShots += r.shots; if (r.winner === null) wins[key][2]++; else wins[key][r.winner]++; }
  console.log(key.padEnd(14), "menang[kiri,kanan,tak-selesai] =", wins[key].join(","), " rata-rata tembakan:", (totalShots / tot).toFixed(1));
}
console.log("OK", R);
