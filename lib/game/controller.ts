import { Ball, HL, HW, L, MAX_SPEED, R, STEP, anyMoving, castRay, isFree, newEvents, rackBalls, stepPhysics, ShotEvents } from "./physics";
import { Group, RuleState, Side, initialRules, resolveShot } from "./rules";
import { Level, chooseCuePlacement, chooseShot, legalTargets } from "./ai";
import { BilliardScene, CamMode } from "./scene";
import { StickDef, TableDef } from "../catalog";

export type Phase = "aiming" | "placing" | "stroke" | "rolling" | "ai-think" | "ai-aim" | "ended";
export interface Hud {
  phase: Phase; turn: Side; groups: [Group | null, Group | null]; ballInHand: boolean;
  message: string; pocketed: number[]; winner: Side | null; mode: CamMode;
}
export interface Options {
  container: HTMLElement; table: TableDef; stick: StickDef; level: Level;
  showGuide: boolean; pixelCap: number; onHud: (h: Hud) => void; onFinish: (winner: Side) => void;
}

export class GameController {
  private sc: BilliardScene;
  private balls: Ball[] = rackBalls();
  private rules: RuleState = initialRules();
  private phase: Phase = "aiming";
  private aim = 0;
  private power = 0.6;
  private ev: ShotEvents = newEvents();
  private before: number[] = [];
  private timer = 0;
  private strokeT = 0;
  private strokePull = 0;
  private pendingSpeed = 0;
  private acc = 0;
  private simTime = 0;
  private place = { x: -L / 4, z: 0 };
  private pocketed: number[] = [];
  private message = "Giliranmu — bidik dan tembak (break).";
  private dragging = false;
  private lastX = 0;
  private raf = 0;
  private prev = 0;
  private dead = false;
  private ro: ResizeObserver;

  constructor(private o: Options) {
    this.sc = new BilliardScene(o.container, o.table, o.stick, o.pixelCap);
    this.sc.ensureBalls(this.balls);
    const cv = this.sc.renderer.domElement;
    cv.addEventListener("pointerdown", this.pd); cv.addEventListener("pointermove", this.pm);
    window.addEventListener("pointerup", this.pu); cv.addEventListener("wheel", this.wheel, { passive: false });
    window.addEventListener("keydown", this.key);
    this.ro = new ResizeObserver(() => this.sc.resize()); this.ro.observe(o.container);
    this.emit(); this.prev = performance.now(); this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- API untuk UI ----------
  setPower(p: number) { this.power = Math.max(0.05, Math.min(1, p)); }
  nudge(d: number) { if (this.phase === "aiming") this.aim += d; }
  toggleCamera() { this.sc.mode = this.sc.mode === "top" ? "behind" : "top"; const c = this.cue(); this.sc.updateCamera(c.x, c.z, this.aim, true); this.emit(); }
  zoomBy(f: number) { this.sc.zoom = Math.max(0.55, Math.min(1.5, this.sc.zoom * f)); }
  setGuide(v: boolean) { this.o.showGuide = v; }
  shoot() {
    if (this.phase !== "aiming") return;
    this.pendingSpeed = 0.5 + this.power * (MAX_SPEED - 0.5);
    this.beginStroke();
  }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect();
    const cv = this.sc.renderer.domElement;
    cv.removeEventListener("pointerdown", this.pd); cv.removeEventListener("pointermove", this.pm);
    window.removeEventListener("pointerup", this.pu); cv.removeEventListener("wheel", this.wheel);
    window.removeEventListener("keydown", this.key);
    this.sc.dispose();
  }

  // ---------- input ----------
  private pd = (e: PointerEvent) => {
    this.dragging = true; this.lastX = e.clientX;
    if (this.phase === "placing") this.movePlace(e); else if (this.phase === "aiming") this.pointAim(e, 0);
  };
  private pm = (e: PointerEvent) => {
    if (this.phase === "placing") this.movePlace(e);
    else if (this.phase === "aiming" && this.dragging) { this.pointAim(e, e.clientX - this.lastX); this.lastX = e.clientX; }
  };
  private pu = (e: PointerEvent) => {
    if (this.phase === "placing" && this.dragging && isFree(this.balls, this.place.x, this.place.z)) {
      this.dragging = false; this.confirmPlace(); return;
    }
    this.dragging = false;
  };
  private wheel = (e: WheelEvent) => { e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.07 : 0.93); };
  private key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") this.nudge(-0.004); else if (e.key === "ArrowRight") this.nudge(0.004);
    else if (e.key === "ArrowUp") this.setPower(this.power + 0.05); else if (e.key === "ArrowDown") this.setPower(this.power - 0.05);
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); this.shoot(); }
  };
  private movePlace(e: PointerEvent) {
    const p = this.sc.groundPoint(e.clientX, e.clientY); if (!p) return;
    this.place = { x: Math.max(-HL + R, Math.min(HL - R, p.x)), z: Math.max(-HW + R, Math.min(HW - R, p.z)) };
    const c = this.cue(); c.x = this.place.x; c.z = this.place.z;
  }
  private pointAim(e: PointerEvent, dx: number) {
    const c = this.cue();
    if (this.sc.mode === "top") {
      const p = this.sc.groundPoint(e.clientX, e.clientY);
      if (p && Math.hypot(p.x - c.x, p.z - c.z) > 0.04) this.aim = Math.atan2(p.z - c.z, p.x - c.x);
    } else this.aim += dx * 0.004;
  }

  // ---------- alur permainan ----------
  private cue() { return this.balls[0]; }
  private emit() {
    this.o.onHud({ phase: this.phase, turn: this.rules.turn, groups: this.rules.groups, ballInHand: this.rules.ballInHand, message: this.message, pocketed: [...this.pocketed], winner: this.rules.winner, mode: this.sc.mode });
  }
  private beginStroke() {
    this.phase = "stroke"; this.strokeT = 0; this.strokePull = 0.03 + this.pendingSpeed / MAX_SPEED * 0.2; this.emit();
  }
  private launch() {
    const c = this.cue();
    c.vx = Math.cos(this.aim) * this.pendingSpeed; c.vz = Math.sin(this.aim) * this.pendingSpeed;
    this.ev = newEvents(); this.before = this.balls.filter((b) => b.active).map((b) => b.id);
    this.acc = 0; this.simTime = 0; this.phase = "rolling"; this.emit();
  }
  private confirmPlace() {
    this.rules.ballInHand = false; this.phase = "aiming"; this.autoAim(); this.message = "Bola putih ditaruh. Bidik dan tembak."; this.emit();
  }
  private autoAim() {
    const c = this.cue(), t = legalTargets(this.balls, this.rules.groups[0]);
    if (!t.length) return;
    const n = t.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    this.aim = Math.atan2(n.z - c.z, n.x - c.x);
  }
  private freeSpot(x: number, z: number) {
    for (let k = 0; k < 40; k++) for (const dz of [0, 0.06, -0.06]) { const px = x + k * 0.03; if (isFree(this.balls, px, z + dz)) return { x: px, z: z + dz }; }
    return { x, z };
  }
  private settle() {
    const res = resolveShot(this.rules, this.ev, this.before);
    this.rules = res.state; this.message = res.message;
    for (const id of this.ev.pocketed) if (id !== 0 && !(id === 8 && res.respot8)) this.pocketed.push(id);
    if (res.respot8) { const e = this.balls.find((b) => b.id === 8)!; const s = this.freeSpot(L / 4, 0); e.active = true; e.x = s.x; e.z = s.z; e.vx = e.vz = 0; this.message += " Bola 8 dikembalikan ke meja."; }
    const c = this.cue();
    if (!c.active) { const s = this.freeSpot(-L / 4, 0); c.active = true; c.x = s.x; c.z = s.z; c.vx = c.vz = 0; }
    if (this.rules.winner !== null) { this.phase = "ended"; this.emit(); this.o.onFinish(this.rules.winner); return; }
    if (this.rules.turn === 0) {
      this.phase = this.rules.ballInHand ? "placing" : "aiming";
      if (this.phase === "placing") this.place = { x: c.x, z: c.z }; else this.autoAim();
    } else { this.phase = "ai-think"; this.timer = 1.1; }
    this.emit();
  }
  private aiStep(dt: number) {
    this.timer -= dt; if (this.timer > 0) return;
    const c = this.cue(), g = this.rules.groups[1];
    if (this.phase === "ai-think") {
      if (this.rules.ballInHand) {
        const p = chooseCuePlacement(this.balls, g, this.o.level); c.x = p.x; c.z = p.z; this.rules.ballInHand = false;
      }
      const s = chooseShot(this.balls, g, this.o.level, this.rules.breakShot);
      this.aim = s.angle; this.pendingSpeed = s.speed; this.phase = "ai-aim"; this.timer = 0.9; this.emit();
    } else if (this.phase === "ai-aim") this.beginStroke();
  }

  private loop = (now: number) => {
    if (this.dead) return;
    const dt = Math.min(0.05, (now - this.prev) / 1000); this.prev = now;
    const c = this.cue();
    if (this.phase === "stroke") {
      this.strokeT += dt;
      if (this.strokeT >= 0.16) this.launch();
    } else if (this.phase === "rolling") {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 60) { stepPhysics(this.balls, this.ev); this.acc -= STEP; n++; this.simTime += STEP; if (!anyMoving(this.balls)) break; }
      if (!anyMoving(this.balls) || this.simTime > 70) { for (const b of this.balls) b.vx = b.vz = 0; this.settle(); }
    } else if (this.phase === "ai-think" || this.phase === "ai-aim") this.aiStep(dt);

    // gambar
    this.sc.syncBalls(this.balls);
    const showStick = c.active && (this.phase === "aiming" || this.phase === "stroke" || this.phase === "ai-aim");
    let pull = 0.02 + this.power * 0.16;
    if (this.phase === "ai-aim") pull = 0.03 + (this.pendingSpeed / MAX_SPEED) * 0.2;
    if (this.phase === "stroke") { const k = Math.min(1, this.strokeT / 0.16); pull = this.strokePull * (1 - k * k) - (k > 0.95 ? 0 : 0); }
    let guide = null;
    if (showStick && this.phase !== "stroke" && this.o.showGuide && this.phase !== "ai-aim") {
      const h = castRay(this.balls, c.x, c.z, this.aim);
      const hb = h.kind === "ball" ? this.balls.find((b) => b.id === h.ballId) : undefined;
      guide = { gx: h.gx, gz: h.gz, ballX: hb?.x, ballZ: hb?.z };
    }
    this.sc.setAim(c.x, c.z, this.aim, pull, showStick, guide);
    this.sc.updateCamera(c.x, c.z, this.aim);
    this.sc.render();
    this.raf = requestAnimationFrame(this.loop);
  };
}
