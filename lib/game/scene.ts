import * as THREE from "three";
import { Ball, HL, HW, L, POCKETS, R, W } from "./physics";
import { StickDef, TableDef } from "../catalog";

const BALL_COLORS: Record<number, string> = {
  1: "#f2c30f", 2: "#1d4ed8", 3: "#dc2626", 4: "#6d28d9", 5: "#f97316", 6: "#15803d", 7: "#7f1d1d", 8: "#0a0a0a",
};
const ballColor = (id: number) => BALL_COLORS[id <= 8 ? id : id - 8];

function ballTexture(id: number): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const g = c.getContext("2d")!;
  const white = "#f5f3ea";
  if (id === 0) { g.fillStyle = white; g.fillRect(0, 0, 256, 128); }
  else {
    const col = ballColor(id);
    g.fillStyle = id > 8 ? white : col; g.fillRect(0, 0, 256, 128);
    if (id > 8) { g.fillStyle = col; g.fillRect(0, 30, 256, 68); }
    for (const cx of [64, 192]) {
      g.fillStyle = white; g.beginPath(); g.arc(cx, 64, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#111"; g.font = "bold 28px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(id), cx, 66);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildTable(def: TableDef): THREE.Group {
  const grp = new THREE.Group();
  const felt = new THREE.MeshStandardMaterial({ color: def.felt, roughness: 0.95 });
  const rail = new THREE.MeshStandardMaterial({ color: def.rail, roughness: 0.45, metalness: 0.15 });
  const frame = new THREE.MeshStandardMaterial({ color: def.frame, roughness: 0.6 });
  const cush = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.felt).multiplyScalar(0.8), roughness: 0.9 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); grp.add(m); return m;
  };
  add(new THREE.BoxGeometry(L + 0.34, 0.02, W + 0.34), felt, 0, -0.011, 0); // alas kain
  const cut = 0.04, rw = 0.13, rh = 0.055;
  // bantalan karet (dalam) dan rangka kayu (luar)
  add(new THREE.BoxGeometry(L + 2 * cut, 0.035, cut), cush, 0, 0.0175, -HW - cut / 2);
  add(new THREE.BoxGeometry(L + 2 * cut, 0.035, cut), cush, 0, 0.0175, HW + cut / 2);
  add(new THREE.BoxGeometry(cut, 0.035, W), cush, -HL - cut / 2, 0.0175, 0);
  add(new THREE.BoxGeometry(cut, 0.035, W), cush, HL + cut / 2, 0.0175, 0);
  add(new THREE.BoxGeometry(L + 2 * (cut + rw), rh, rw), rail, 0, rh / 2, -HW - cut - rw / 2);
  add(new THREE.BoxGeometry(L + 2 * (cut + rw), rh, rw), rail, 0, rh / 2, HW + cut + rw / 2);
  add(new THREE.BoxGeometry(rw, rh, W + 2 * cut), rail, -HL - cut - rw / 2, rh / 2, 0);
  add(new THREE.BoxGeometry(rw, rh, W + 2 * cut), rail, HL + cut + rw / 2, rh / 2, 0);
  const pk = new THREE.MeshStandardMaterial({ color: "#020202", roughness: 1 });
  for (const p of POCKETS) add(new THREE.CylinderGeometry(p.r, p.r, rh + 0.004, 28), pk, p.x * 1.0, rh / 2 + 0.002, p.z * 1.0);
  // badan dan kaki
  add(new THREE.BoxGeometry(L + 0.2 + 2 * rw, 0.22, W + 0.2 + 2 * rw), frame, 0, -0.13, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.16, 0.7, 0.16), frame, sx * (HL + 0.12), -0.6, sz * (HW + 0.12));
  return grp;
}

export function buildStick(def: StickDef): THREE.Group {
  const g = new THREE.Group(); // ujung tip di x=0, pangkal di x=-1.45
  const mk = (len: number, r0: number, r1: number, color: string, x: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 }));
    m.rotation.z = Math.PI / 2; m.position.x = x; g.add(m);
  };
  mk(0.012, 0.0045, 0.0045, "#7dd3fc", -0.006); // tip
  mk(0.8, 0.0052, 0.0095, def.shaft, -0.418);
  mk(0.02, 0.0097, 0.0099, def.accent, -0.83);
  mk(0.6, 0.0099, 0.0135, def.butt, -1.14);
  mk(0.02, 0.0135, 0.0137, def.accent, -1.45);
  return g;
}

export type CamMode = "top" | "behind";

export class BilliardScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.05, 40);
  meshes = new Map<number, THREE.Mesh>();
  last = new Map<number, { x: number; z: number }>();
  stick: THREE.Group;
  guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  guide2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xe6c25c }));
  ghost = new THREE.Mesh(new THREE.RingGeometry(R * 0.92, R, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  mode: CamMode = "top";
  zoom = 1;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -R);
  private camPos = new THREE.Vector3();
  private lookAt = new THREE.Vector3();
  private disposed = false;

  constructor(private el: HTMLElement, table: TableDef, stick: StickDef, pixelRatioCap = 2) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.touchAction = "none";
    this.renderer.domElement.style.display = "block";
    el.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color("#0b0b0e");
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const key = new THREE.DirectionalLight(0xfff2d6, 1.4); key.position.set(0.6, 3, 0.8); this.scene.add(key);
    const fill = new THREE.PointLight(0xffe2a8, 0.6, 8); fill.position.set(0, 1.6, 0); this.scene.add(fill);
    this.scene.add(buildTable(table));
    this.stick = buildStick(stick); this.scene.add(this.stick);
    this.scene.add(this.guide, this.guide2, this.ghost);
    this.guide.position.y = this.guide2.position.y = R; this.ghost.position.y = R;
    this.resize();
  }

  ensureBalls(balls: Ball[]) {
    if (this.meshes.size) return;
    const geo = new THREE.SphereGeometry(R, 32, 20);
    for (const b of balls) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ballTexture(b.id), roughness: 0.22, metalness: 0.05 }));
      m.position.set(b.x, R, b.z); this.scene.add(m); this.meshes.set(b.id, m); this.last.set(b.id, { x: b.x, z: b.z });
    }
  }

  syncBalls(balls: Ball[]) {
    const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const b of balls) {
      const m = this.meshes.get(b.id); if (!m) continue;
      m.visible = b.active;
      const l = this.last.get(b.id)!;
      const dx = b.x - l.x, dz = b.z - l.z, d = Math.hypot(dx, dz);
      if (d > 1e-7 && d < 0.5) { ax.set(dz, 0, -dx).normalize(); q.setFromAxisAngle(ax, d / R); m.quaternion.premultiply(q); }
      m.position.set(b.x, R, b.z); l.x = b.x; l.z = b.z;
    }
  }

  /** Posisikan stik & garis bidik. pull = jarak tarik (m). */
  setAim(cx: number, cz: number, ang: number, pull: number, showStick: boolean, guide: { gx: number; gz: number; ballX?: number; ballZ?: number } | null) {
    this.stick.visible = showStick;
    this.stick.position.set(cx - Math.cos(ang) * (R + 0.012 + pull), R + 0.018, cz - Math.sin(ang) * (R + 0.012 + pull));
    this.stick.rotation.set(0, -ang, -0.05); // pangkal sedikit terangkat agar melewati bantalan
    const on = !!guide && showStick;
    this.guide.visible = this.guide2.visible = this.ghost.visible = on;
    if (on && guide) {
      this.guide.geometry.setFromPoints([new THREE.Vector3(cx, 0, cz), new THREE.Vector3(guide.gx, 0, guide.gz)]);
      this.ghost.position.set(guide.gx, R, guide.gz);
      if (guide.ballX !== undefined && guide.ballZ !== undefined) {
        const dx = guide.ballX - guide.gx, dz = guide.ballZ - guide.gz, l = Math.hypot(dx, dz) || 1;
        this.guide2.visible = true;
        this.guide2.geometry.setFromPoints([new THREE.Vector3(guide.ballX, 0, guide.ballZ), new THREE.Vector3(guide.ballX + (dx / l) * 0.28, 0, guide.ballZ + (dz / l) * 0.28)]);
      } else this.guide2.visible = false;
    }
  }

  groundPoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1, ny = -((clientY - r.top) / r.height) * 2 + 1;
    this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.plane, p) ? { x: p.x, z: p.z } : null;
  }

  resize() {
    const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%"; this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /** cx,cz,ang: posisi bola putih & arah bidik untuk kamera "behind". */
  updateCamera(cx: number, cz: number, ang: number, snap = false) {
    const aspect = this.camera.aspect, t = Math.tan((this.camera.fov * Math.PI) / 360);
    if (this.mode === "top") {
      const portrait = aspect < 1.1;
      const need = (L + 0.42) * 1.0, h = portrait ? need / (2 * t) : Math.max(need / (2 * t * aspect), (W + 0.42) / (2 * t));
      this.camPos.set(0, h * this.zoom * 1.02, 0.0001); this.lookAt.set(0, 0, 0);
      this.camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1);
    } else {
      const back = 0.95 * this.zoom, hgt = 0.5 * this.zoom;
      this.camPos.set(cx - Math.cos(ang) * back, hgt, cz - Math.sin(ang) * back);
      this.lookAt.set(cx + Math.cos(ang) * 0.6, 0, cz + Math.sin(ang) * 0.6);
      this.camera.up.set(0, 1, 0);
    }
    if (snap || this.mode === "top") this.camera.position.copy(this.camPos);
    else this.camera.position.lerp(this.camPos, 0.18);
    this.camera.lookAt(this.lookAt);
  }

  render() { if (!this.disposed) this.renderer.render(this.scene, this.camera); }

  dispose() {
    this.disposed = true;
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); });
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
