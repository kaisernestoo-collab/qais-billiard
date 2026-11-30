"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildTable } from "@/lib/game/scene";
import { getTable, TableDef } from "@/lib/catalog";
import { R } from "@/lib/game/physics";
import { loadSettings } from "@/lib/settings";

export default function TablePreview({ tableId }: { tableId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!; const def: TableDef = getTable(tableId);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, loadSettings().quality === "low" ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement); renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const key = new THREE.DirectionalLight(0xfff0cf, 1.5); key.position.set(1.5, 3, 1); scene.add(key);
    const table = buildTable(def); scene.add(table);
    const cols = [0xf2c30f, 0x1d4ed8, 0xdc2626, 0x6d28d9, 0xf97316, 0x15803d, 0x7f1d1d, 0x111111, 0xf5f3ea];
    const geo = new THREE.SphereGeometry(R, 20, 14); const mats: THREE.Material[] = [];
    const fx = 0.635, dx = Math.sqrt(3) * R + 0.001; let k = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) {
      const m = new THREE.MeshStandardMaterial({ color: cols[k++ % cols.length], roughness: 0.25 }); mats.push(m);
      const b = new THREE.Mesh(geo, m); b.position.set(fx + r * dx, R, (c - r / 2) * 2 * (R + 0.0004)); scene.add(b);
    }
    const cm = new THREE.MeshStandardMaterial({ color: 0xf5f3ea, roughness: 0.25 }); mats.push(cm);
    const cue = new THREE.Mesh(geo, cm); cue.position.set(-0.635, R, 0.02); scene.add(cue);
    const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
    const resize = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(el);
    let raf = 0; const t0 = performance.now();
    const loop = (now: number) => {
      const a = ((now - t0) / 1000) * 0.18;
      const rad = cam.aspect < 1 ? 5.6 : 4.2;
      cam.position.set(Math.sin(a) * rad * 0.55, 2.3, Math.cos(a) * rad * 0.9 + (cam.aspect < 1 ? 0.6 : 0));
      cam.lookAt(0, -0.05, 0); renderer.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [tableId]);
  return <div ref={ref} className="h-full w-full" aria-label="Pratinjau meja billiard 3D" />;
}
