import { Ball, HL, HW, POCKETS, R, MAX_SPEED, castRay, isFree } from "./physics";
import { Group, groupOf } from "./rules";

export type Level = "LOW" | "MEDIUM" | "HIGH";
const ANGLE_NOISE: Record<Level, number> = { LOW: 0.075, MEDIUM: 0.03, HIGH: 0.006 };
const A = 1.2; // perkiraan perlambatan efektif untuk menghitung kekuatan

export interface Shot { angle: number; speed: number; score: number; target: number }

/** Bola yang sah untuk disasar oleh pemain dengan grup tertentu. */
export function legalTargets(balls: Ball[], group: Group | null): Ball[] {
  const live = balls.filter((b) => b.active && b.id !== 0);
  if (!group) return live.filter((b) => b.id !== 8);
  const mine = live.filter((b) => groupOf(b.id) === group);
  return mine.length ? mine : live.filter((b) => b.id === 8);
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Semua tembakan masuk-lubang yang mungkin dari posisi bola putih (cx, cz). */
export function enumerateShots(balls: Ball[], cx: number, cz: number, targets: Ball[]): Shot[] {
  const out: Shot[] = [];
  for (const t of targets) {
    for (const p of POCKETS) {
      // titik bidik sedikit ke dalam mulut lubang
      const inward = p.x === 0 ? 0.015 : 0.03;
      const px = p.x - Math.sign(p.x) * inward, pz = p.z - Math.sign(p.z) * (p.x === 0 ? 0.04 : 0.03);
      const dxp = px - t.x, dzp = pz - t.z, dist2 = Math.hypot(dxp, dzp) || 1e-6;
      const ux = dxp / dist2, uz = dzp / dist2;
      const gx = t.x - ux * 2 * R, gz = t.z - uz * 2 * R; // posisi bola putih saat menumbuk
      if (gx < -HL + R || gx > HL - R || gz < -HW + R || gz > HW - R) continue;
      const vx = gx - cx, vz = gz - cz, dist1 = Math.hypot(vx, vz);
      if (dist1 < 1e-4) continue;
      const cut = (vx / dist1) * ux + (vz / dist1) * uz;
      if (cut < 0.3) continue;
      let blocked = false;
      for (const o of balls) {
        if (!o.active || o.id === 0 || o.id === t.id) continue;
        if (segDist(o.x, o.z, cx, cz, gx, gz) < 2 * R * 0.98 || segDist(o.x, o.z, t.x, t.z, px, pz) < 2 * R * 0.98) { blocked = true; break; }
      }
      if (blocked) continue;
      const vt = Math.sqrt(2 * A * dist2) + 0.55;
      const vhit = vt / Math.max(0.45, cut);
      const speed = Math.min(MAX_SPEED - 0.4, Math.max(1.4, Math.sqrt(vhit * vhit + 2 * A * dist1)));
      out.push({ angle: Math.atan2(vz, vx), speed, score: cut * 1.2 - dist1 * 0.18 - dist2 * 0.3, target: t.id });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

const gauss = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function chooseShot(balls: Ball[], group: Group | null, level: Level, breakShot: boolean, rng: () => number = Math.random): { angle: number; speed: number } {
  const cue = balls.find((b) => b.id === 0)!;
  const noise = ANGLE_NOISE[level];
  if (breakShot) {
    const head = balls.filter((b) => b.active && b.id !== 0).sort((a, b) => a.x - b.x)[0];
    return { angle: Math.atan2(head.z - cue.z, head.x - cue.x) + gauss(rng) * noise, speed: level === "LOW" ? 4.4 : level === "MEDIUM" ? 5.4 : MAX_SPEED - 0.2 };
  }
  const targets = legalTargets(balls, group);
  const shots = enumerateShots(balls, cue.x, cue.z, targets);
  let pick: Shot | undefined;
  if (shots.length) {
    if (level === "HIGH") pick = shots[0];
    else if (level === "MEDIUM") pick = shots[Math.min(shots.length - 1, Math.floor(rng() * Math.min(3, shots.length)))];
    else pick = rng() < 0.55 ? shots[Math.floor(rng() * shots.length)] : undefined; // LOW sering asal tembak
  }
  if (pick) {
    let speed = pick.speed;
    if (level === "LOW") speed *= 0.75 + rng() * 0.7;
    else if (level === "MEDIUM") speed *= 0.9 + rng() * 0.2;
    return { angle: pick.angle + gauss(rng) * noise, speed: Math.min(MAX_SPEED, Math.max(1.2, speed)) };
  }
  // tidak ada tembakan bersih: sentuh bola sah terdekat (aman dari foul "bola salah")
  const near = targets.slice().sort((a, b) => Math.hypot(a.x - cue.x, a.z - cue.z) - Math.hypot(b.x - cue.x, b.z - cue.z))[0];
  const ang = Math.atan2(near.z - cue.z, near.x - cue.x);
  const d = Math.hypot(near.x - cue.x, near.z - cue.z);
  return { angle: ang + gauss(rng) * noise, speed: Math.min(4.5, 1.6 + d * 1.5 + rng() * 0.8) };
}

/** Pilih posisi bola putih saat ball-in-hand. */
export function chooseCuePlacement(balls: Ball[], group: Group | null, level: Level, rng: () => number = Math.random): { x: number; z: number } {
  const targets = legalTargets(balls, group);
  let best = { x: -HL / 2, z: 0, score: -Infinity };
  const tries = level === "LOW" ? 6 : level === "MEDIUM" ? 30 : 90;
  for (let i = 0; i < tries; i++) {
    const x = (rng() * 2 - 1) * (HL - 2 * R), z = (rng() * 2 - 1) * (HW - 2 * R);
    if (!isFree(balls, x, z)) continue;
    let sc = -1;
    if (level !== "LOW") {
      const s = enumerateShots(balls, x, z, targets);
      sc = s.length ? s[0].score : -1;
    } else sc = rng();
    if (sc > best.score) best = { x, z, score: sc };
  }
  if (best.score === -Infinity) { // fallback: cari titik bebas mana pun
    for (let x = -HL / 2; x < HL; x += 0.1) for (const z of [0, 0.2, -0.2, 0.4, -0.4]) if (isFree(balls, x, z)) return { x, z };
  }
  return { x: best.x, z: best.z };
}

export { castRay };
