// Fisika billiard 2D (bidang XZ), satuan meter. Murni TypeScript, tanpa dependensi (jalan di browser).
export const L = 2.54;
export const W = 1.27;
export const HL = L / 2;
export const HW = W / 2;
export const R = 0.0286;
export const STEP = 1 / 360;
export const MAX_SPEED = 6.4;
const DECEL = 0.9; // gesekan guling (m/s^2)
const DRAG = 0.12; // redaman proporsional
const REST_BALL = 0.96;
const REST_RAIL = 0.78;
const STOP = 0.012;

export interface Pocket { x: number; z: number; r: number }
export const POCKETS: Pocket[] = [
  { x: -HL, z: -HW, r: 0.068 }, { x: HL, z: -HW, r: 0.068 },
  { x: -HL, z: HW, r: 0.068 }, { x: HL, z: HW, r: 0.068 },
  { x: 0, z: -HW - 0.01, r: 0.056 }, { x: 0, z: HW + 0.01, r: 0.056 },
];

export interface Ball { id: number; x: number; z: number; vx: number; vz: number; active: boolean }

export interface ShotEvents {
  firstHit: number | null; // id bola pertama yang disentuh bola putih
  pocketed: number[]; // urutan bola masuk
  rail: boolean; // ada bola menyentuh bantalan setelah kontak pertama
}
export const newEvents = (): ShotEvents => ({ firstHit: null, pocketed: [], rail: false });

export const rackBalls = (rng: () => number = Math.random): Ball[] => {
  const balls: Ball[] = [{ id: 0, x: -L / 4, z: 0, vx: 0, vz: 0, active: true }];
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(solids); shuffle(stripes);
  const cornerA = solids.pop()!, cornerB = stripes.pop()!;
  const rest = shuffle([...solids, ...stripes]);
  const dx = Math.sqrt(3) * R + 0.0006, dz = R + 0.0003;
  const fx = L / 4;
  const corners = rng() < 0.5 ? [cornerA, cornerB] : [cornerB, cornerA];
  for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) {
    let id: number;
    if (r === 2 && c === 1) id = 8;
    else if (r === 4 && c === 0) id = corners[0];
    else if (r === 4 && c === 4) id = corners[1];
    else id = rest.pop()!;
    balls.push({ id, x: fx + r * dx, z: (c - r / 2) * 2 * dz, vx: 0, vz: 0, active: true });
  }
  return balls;
};

export const anyMoving = (balls: Ball[]) => balls.some((b) => b.active && (b.vx !== 0 || b.vz !== 0));

/** Satu langkah simulasi (dt = STEP). Mengisi `ev` dengan kejadian penting untuk aturan. */
export function stepPhysics(balls: Ball[], ev: ShotEvents, dt = STEP) {
  const minX = -HL + R, maxX = HL - R, minZ = -HW + R, maxZ = HW - R;
  for (const b of balls) {
    if (!b.active) continue;
    let s = Math.hypot(b.vx, b.vz);
    if (s === 0) continue;
    const ns = (s - DECEL * dt) * (1 - DRAG * dt);
    if (ns < STOP) { b.vx = 0; b.vz = 0; continue; }
    const k = ns / s; b.vx *= k; b.vz *= k;
    b.x += b.vx * dt; b.z += b.vz * dt;
    // lubang
    for (const p of POCKETS) {
      if (Math.hypot(b.x - p.x, b.z - p.z) < p.r) { b.active = false; b.vx = 0; b.vz = 0; ev.pocketed.push(b.id); break; }
    }
    if (!b.active) continue;
    // bantalan
    let hit = false;
    if (b.x < minX) { b.x = minX; b.vx = Math.abs(b.vx) * REST_RAIL; hit = true; }
    else if (b.x > maxX) { b.x = maxX; b.vx = -Math.abs(b.vx) * REST_RAIL; hit = true; }
    if (b.z < minZ) { b.z = minZ; b.vz = Math.abs(b.vz) * REST_RAIL; hit = true; }
    else if (b.z > maxZ) { b.z = maxZ; b.vz = -Math.abs(b.vz) * REST_RAIL; hit = true; }
    if (hit && ev.firstHit !== null) ev.rail = true;
  }
  // tumbukan bola-bola
  const D = 2 * R;
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]; if (!a.active) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const c = balls[j]; if (!c.active) continue;
      const dx = c.x - a.x, dz = c.z - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= D * D) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = dx / d, nz = dz / d;
      const push = (D - d) / 2;
      a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push;
      const rv = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
      if (rv > 0) {
        const imp = ((1 + REST_BALL) / 2) * rv;
        a.vx -= imp * nx; a.vz -= imp * nz; c.vx += imp * nx; c.vz += imp * nz;
        if (ev.firstHit === null && (a.id === 0 || c.id === 0)) ev.firstHit = a.id === 0 ? c.id : a.id;
      }
    }
  }
}

/** Bola tidak menimpa bola lain dan berada di dalam meja. */
export function isFree(balls: Ball[], x: number, z: number, ignoreId = 0): boolean {
  if (x < -HL + R || x > HL - R || z < -HW + R || z > HW - R) return false;
  for (const p of POCKETS) if (Math.hypot(x - p.x, z - p.z) < p.r + R * 0.5) return false;
  return !balls.some((b) => b.active && b.id !== ignoreId && Math.hypot(b.x - x, b.z - z) < 2 * R + 0.002);
}

export interface RayHit { dist: number; kind: "ball" | "rail" | "none"; ballId?: number; gx: number; gz: number }
/** Sinar dari bola putih: kembalikan posisi pusat bola putih saat kontak pertama (untuk garis bidik). */
export function castRay(balls: Ball[], ox: number, oz: number, ang: number): RayHit {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let best: RayHit = { dist: Infinity, kind: "none", gx: ox, gz: oz };
  for (const b of balls) {
    if (!b.active || b.id === 0) continue;
    const fx = b.x - ox, fz = b.z - oz;
    const proj = fx * dx + fz * dz;
    if (proj <= 0) continue;
    const perp2 = fx * fx + fz * fz - proj * proj;
    const D2 = 4 * R * R;
    if (perp2 > D2) continue;
    const t = proj - Math.sqrt(D2 - perp2);
    if (t >= 0 && t < best.dist) best = { dist: t, kind: "ball", ballId: b.id, gx: ox + dx * t, gz: oz + dz * t };
  }
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (HL - R - ox) / dx); else if (dx < -1e-9) t = Math.min(t, (-HL + R - ox) / dx);
  if (dz > 1e-9) t = Math.min(t, (HW - R - oz) / dz); else if (dz < -1e-9) t = Math.min(t, (-HW + R - oz) / dz);
  if (t < best.dist) best = { dist: t, kind: "rail", gx: ox + dx * t, gz: oz + dz * t };
  return best;
}
