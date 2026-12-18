import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { angleOf, doorsOf, faceOf, LEAF_BOTTOM, LEAF_TOP, moveDoors } from './doors';
import type { Layout } from './layout';

const DARK = '#1e2024';
const CHROME = '#c9ced4';

function part(w: number, h: number, d: number, x: number, y: number, z: number, color: string) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const c = new THREE.Color(color);
  const rgb = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
  return g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

/** Створка: рама, ручка у свободного края и стекло. Петля в начале координат, створка идёт по x в сторону dir. */
function leaf(w: number, dir: 1 | -1) {
  const h = LEAF_TOP - LEAF_BOTTOM;
  const mid = (LEAF_TOP + LEAF_BOTTOM) / 2;
  const x = (v: number) => dir * v;
  const frame = mergeGeometries([
    part(0.045, h, 0.03, x(0.0225), mid, 0, DARK), part(0.045, h, 0.03, x(w - 0.0225), mid, 0, DARK),
    part(w, 0.075, 0.03, x(w / 2), LEAF_BOTTOM + 0.0375, 0, DARK), part(w, 0.05, 0.03, x(w / 2), LEAF_TOP - 0.025, 0, DARK),
    part(0.024, 0.62, 0.024, x(w - 0.085), 1.08, 0.058, CHROME),
    ...[0.83, 1.33].map((y) => part(0.02, 0.02, 0.045, x(w - 0.085), y, 0.035, CHROME)),
  ])!;
  const glass = new THREE.PlaneGeometry(w - 0.08, h - 0.115).translate(x(w / 2), mid + 0.01, 0);
  return { frame, glass };
}

/** Стекло: внизу запотело от холода, по диагонали — блик. */
function frostTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d')!;
  const fog = g.createLinearGradient(0, 256, 0, 0);
  fog.addColorStop(0, 'rgba(236,247,255,0.62)'); fog.addColorStop(0.16, 'rgba(236,247,255,0.22)');
  fog.addColorStop(0.55, 'rgba(236,247,255,0.1)'); fog.addColorStop(1, 'rgba(236,247,255,0.16)');
  g.fillStyle = fog;
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath(); g.moveTo(10, 0); g.lineTo(34, 0); g.lineTo(4, 120); g.lineTo(-20, 120); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Светящаяся полоса над дверцами со снежинками: сразу видно, что здесь холодно. */
function frostSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, '#f3fbff'); bg.addColorStop(1, '#bfe2fb');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#2a7fc0'; g.lineCap = 'round';
  for (const [cx, r] of [[64, 20], [192, 20]] as const) {
    g.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const ex = cx + Math.cos(a) * r;
      const ey = 32 + Math.sin(a) * r;
      g.beginPath(); g.moveTo(cx, 32); g.lineTo(ex, ey); g.stroke();
      g.lineWidth = 3;
      for (const q of [-0.6, 0.6]) {
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.55, 32 + Math.sin(a) * r * 0.55); g.lineTo(cx + Math.cos(a) * r * 0.55 + Math.cos(a + q) * 8, 32 + Math.sin(a) * r * 0.55 + Math.sin(a + q) * 8); g.stroke();
      }
      g.lineWidth = 4;
    }
  }
  g.fillStyle = '#2a7fc0';
  for (const x of [0, 128, 256]) g.fillRect(x - 1, 22, 2, 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Полоса над дверцами: снежинки повторяются примерно через 0,7 м. */
function signShape(len: number) {
  const g = new THREE.PlaneGeometry(len - 0.06, 0.15);
  const uv = g.attributes.uv;
  const n = Math.max(1, Math.round(len / 0.7));
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
  return g;
}

/** Дверцы всех холодильников для напитков. Открытые двигает moveDoors, здесь только поворот створок. */
export const Coolers = memo(function Coolers({ layout }: { layout: Layout }) {
  const doors = doorsOf(layout);
  const shapes = useMemo(() => {
    const out = new Map<string, ReturnType<typeof leaf>>();
    for (const d of doors) { const k = `${d.w.toFixed(3)}|${d.dir}`; if (!out.has(k)) out.set(k, leaf(d.w, d.dir)); }
    return out;
  }, [doors]);
  useEffect(() => () => shapes.forEach((s) => { s.frame.dispose(); s.glass.dispose(); }), [shapes]);
  const signs = useMemo(() => layout.racks.filter((r) => r.style === 'cooler').flatMap((r) => ([1, -1] as const).map((side) => ({
    key: `${r.id}|${side}`, shape: signShape(r.len),
    at: new THREE.Matrix4().makeRotationY(r.turned ? Math.PI / 2 : 0).setPosition(r.x, 0, r.z)
      .multiply(new THREE.Matrix4().makeRotationY(side === 1 ? 0 : Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, LEAF_TOP + 0.1, faceOf(r) + 0.04)),
  }))), [layout]);
  useEffect(() => () => signs.forEach((s) => s.shape.dispose()), [signs]);
  const mats = useMemo(() => {
    const frost = frostTexture();
    const sign = frostSignTexture();
    return {
      frost, sign,
      frame: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 }),
      glass: new THREE.MeshPhysicalMaterial({ map: frost, transparent: true, roughness: 0.05, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 }),
    };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const swing = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    moveDoors(layout, Math.min(dt, 0.1));
    doors.forEach((d, i) => { const g = swing.current[i]; if (g) g.rotation.y = -d.dir * angleOf(d.key); });
  });
  return (
    <>
      {doors.map((d, i) => {
        const s = shapes.get(`${d.w.toFixed(3)}|${d.dir}`)!;
        return (
          <group key={d.key} matrix={d.matrix} matrixAutoUpdate={false}>
            <group ref={(g) => { swing.current[i] = g; }}>
              <mesh geometry={s.frame} material={mats.frame} />
              <mesh geometry={s.glass} material={mats.glass} />
            </group>
          </group>
        );
      })}
      {signs.map((s) => (
        <mesh key={s.key} geometry={s.shape} matrix={s.at} matrixAutoUpdate={false}>
          <meshBasicMaterial map={mats.sign} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
});
