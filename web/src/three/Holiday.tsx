import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
type Quality = 'low' | 'medium' | 'high';
import { type Layout, RACK_H } from './layout';
import { canvasTexture, shadowTexture } from './textures';
import { rand } from './visuals';

// Новогоднее убранство: хвойные гирлянды с огоньками, ёлки, подарки, снеговик, снежинки, баннер.
// Всё неподвижно, поэтому повторы — InstancedMesh, а разные формы одного материала — одна склеенная геометрия.
const CEIL = 3.5;
const V = THREE.Vector3;
type Geo = THREE.BufferGeometry;
const FONT = '"Rubik Variable", sans-serif';

/** Матрица: позиция, поворот так, чтобы ось Y смотрела вдоль dir, масштаб. */
const _q = new THREE.Quaternion();
const _up = new V(0, 1, 0);
function aim(at: THREE.Vector3, dir: THREE.Vector3, s: number | THREE.Vector3, spin = 0) {
  _q.setFromUnitVectors(_up, dir.clone().normalize());
  if (spin) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_up, spin));
  return new THREE.Matrix4().compose(at, _q, typeof s === 'number' ? new V(s, s, s) : s);
}

/** Набор будущих экземпляров одной формы. */
class Batch {
  m: THREE.Matrix4[] = [];
  c: THREE.Color[] = [];
  add(m: THREE.Matrix4, c: THREE.Color) { this.m.push(m); this.c.push(c); }
}
interface Sets { tuft: Batch; bulb: Batch; ball: Batch; bow: Batch; flake: Batch }
const sets = (): Sets => ({ tuft: new Batch(), bulb: new Batch(), ball: new Batch(), bow: new Batch(), flake: new Batch() });

const NEEDLES = ['#1d4a24', '#24592b', '#2d6a32', '#18401f', '#33763a'].map((c) => new THREE.Color(c));
/** Разноцветные огоньки: красный, зелёный, синий, жёлтый, тёплый белый, розовый. */
const WARM = [new THREE.Color(2.2, 0.35, 0.3), new THREE.Color(0.35, 1.9, 0.45), new THREE.Color(0.45, 0.8, 2.4), new THREE.Color(2.3, 1.7, 0.35), new THREE.Color(2, 1.35, 0.75), new THREE.Color(1.9, 0.5, 1.6)];
const BALLS = ['#b5121b', '#d4a017', '#c0c5cc', '#a10e2b', '#e0b43a'].map((c) => new THREE.Color(c));
let seed = 1;
const r = () => rand(seed++);

/**
 * Хвойная гирлянда вдоль кривой: пучки иголок во все стороны, огоньки, иногда шары.
 * thick — радиус «пушистости», step — шаг вдоль кривой.
 */
function garland(s: Sets, curve: THREE.Curve<THREE.Vector3>, o: { thick?: number; step?: number; bulbs?: number; balls?: number; fine?: boolean } = {}) {
  const thick = o.thick ?? 0.075; const len = curve.getLength(); const step = (o.step ?? 0.034) / (o.fine === false ? 0.6 : 1);
  const n = Math.max(2, Math.round(len / step));
  const p = new V(); const t = new V(); const side = new V(); const up = new V();
  for (let i = 0; i <= n; i++) {
    const u = i / n; curve.getPointAt(u, p); curve.getTangentAt(u, t);
    side.crossVectors(t, _up); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, t).normalize();
    for (let k = 0; k < 3; k++) {
      const a = r() * Math.PI * 2; const dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).addScaledVector(t, (r() - 0.5) * 0.8).normalize();
      s.tuft.add(aim(p.clone().addScaledVector(dir, thick * 0.35), dir, new V(1, (thick / 0.075) * (0.85 + r() * 0.4), 1), r() * 6), NEEDLES[Math.floor(r() * NEEDLES.length)].clone().multiplyScalar(0.8 + r() * 0.4));
    }
  }
  const nb = Math.round(len * (o.bulbs ?? 9));
  for (let i = 0; i < nb; i++) {
    curve.getPointAt((i + r() * 0.5) / nb, p); const a = r() * Math.PI * 2;
    s.bulb.add(new THREE.Matrix4().makeTranslation(p.x + Math.cos(a) * thick * 0.9, p.y + Math.sin(a) * thick * 0.9 - 0.01, p.z + Math.sin(a + 1) * thick * 0.9), WARM[i % WARM.length]);
  }
  const nballs = Math.round(len * (o.balls ?? 0));
  for (let i = 0; i < nballs; i++) {
    curve.getPointAt((i + 0.5) / nballs, p);
    s.ball.add(new THREE.Matrix4().compose(p.clone().add(new V(0, -thick - 0.03, 0)), new THREE.Quaternion(), new V(1, 1, 1).multiplyScalar(0.75 + r() * 0.5)), BALLS[i % BALLS.length]);
  }
}
/** Провисающая гирлянда между точками: дуга с прогибом sag. */
function swags(a: THREE.Vector3, b: THREE.Vector3, count: number, sag: number) {
  const out: THREE.Curve<THREE.Vector3>[] = [];
  for (let i = 0; i < count; i++) {
    const p0 = a.clone().lerp(b, i / count); const p1 = a.clone().lerp(b, (i + 1) / count);
    const mid = p0.clone().lerp(p1, 0.5); mid.y -= sag * 2;
    out.push(new THREE.QuadraticBezierCurve3(p0, mid, p1));
  }
  return out;
}

/** Ёлка: «пучки» хвои по конусу, плотнее у ствола; шары, огоньки по спирали, звезда. */
function tree(s: Sets, x: number, z: number, H: number, fine: boolean) {
  const R = H * 0.38; const n = fine ? 2600 : 1300;
  for (let i = 0; i < n; i++) {
    const t = Math.pow(r(), 0.8); const y = 0.3 + t * (H - 0.35); const k = 1 - t; const rad = R * k * (0.45 + 0.55 * Math.sqrt(r())) + 0.03;
    const a = r() * Math.PI * 2; const dir = new V(Math.cos(a), -0.35 - r() * 0.3, Math.sin(a)).normalize();
    // ярусы: край каждого яруса чуть ниже, как у настоящей ели
    const tier = (y * 4.2) % 1;
    s.tuft.add(aim(new V(x + Math.cos(a) * rad, y - tier * 0.12, z + Math.sin(a) * rad), dir, new V(2.4, 1.6 + k * 1.4, 2.4), r() * 6), NEEDLES[Math.floor(r() * NEEDLES.length)].clone().multiplyScalar(0.55 + (rad / (R * k + 0.03)) * 0.6));
  }
  const nb = fine ? 170 : 110;
  for (let i = 0; i < nb; i++) {
    const t = i / nb; const y = 0.35 + t * (H - 0.5); const a = t * Math.PI * 2 * 7; const rad = R * (1 - t) * 0.96 + 0.04;
    s.bulb.add(new THREE.Matrix4().makeTranslation(x + Math.cos(a) * rad, y, z + Math.sin(a) * rad), WARM[i % WARM.length]);
  }
  for (let i = 0; i < 46; i++) {
    const t = 0.05 + r() * 0.85; const y = 0.35 + t * (H - 0.5); const a = r() * Math.PI * 2; const rad = R * (1 - t) * 0.92 + 0.05;
    s.ball.add(new THREE.Matrix4().compose(new V(x + Math.cos(a) * rad, y - 0.03, z + Math.sin(a) * rad), new THREE.Quaternion(), new V(1, 1, 1).multiplyScalar(1.1 + r() * 0.8)), BALLS[i % BALLS.length]);
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; const t = 0.25 + (i % 3) * 0.2; s.bow.add(aim(new V(x + Math.cos(a) * R * (1 - t) * 0.95, 0.35 + t * (H - 0.5), z + Math.sin(a) * R * (1 - t) * 0.95), new V(0, 1, 0), 0.75, -a + Math.PI / 2), new THREE.Color('#c0131c')); }
}

// ---------- формы ----------
function bowGeo() {
  const loop = (q: number) => new THREE.TorusGeometry(0.045, 0.016, 8, 18).scale(1.25, 0.8, 0.45).rotateZ(q * 0.35).translate(q * 0.055, 0.008, 0);
  const tail = (q: number) => new THREE.BoxGeometry(0.03, 0.11, 0.008).translate(0, -0.055, 0).rotateZ(q * 0.32).translate(q * 0.012, -0.012, 0.004);
  return mergeGeometries([loop(-1), loop(1), new THREE.SphereGeometry(0.022, 12, 8).scale(1, 1, 0.7), tail(-1), tail(1)].map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
function starGeo() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? 0.07 : 0.17; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2 }).center();
}
/** Снеговик: три кома, глаза-угольки, морковка, цилиндр, шарф, руки-ветки. Вершины окрашены, одна геометрия. */
function snowmanGeo() {
  const parts: Geo[] = []; const col = (g: Geo, c: string) => { const k = new THREE.Color(c); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const snow = (rr: number, y: number) => { const g = new THREE.SphereGeometry(rr, 40, 28); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V().fromBufferAttribute(p, i); v.multiplyScalar(1 + (rand(i * 0.37 + rr) - 0.5) * 0.025); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return col(g.translate(0, y, 0), '#d9dee6'); };
  parts.push(snow(0.4, 0.36), snow(0.29, 0.95), snow(0.21, 1.38));
  parts.push(col(new THREE.CylinderGeometry(0.62, 0.7, 0.08, 32).translate(0, 0.02, 0), '#eef2f8'));
  for (const q of [-1, 1]) parts.push(col(new THREE.SphereGeometry(0.022, 10, 8).translate(q * 0.07, 1.44, 0.19), '#141414'));
  for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.25; parts.push(col(new THREE.SphereGeometry(0.014, 8, 6).translate(Math.sin(a) * 0.15, 1.31 - Math.cos(a) * 0.035, 0.16 + Math.cos(a) * 0.03), '#1a1a1a')); }
  for (let i = 0; i < 3; i++) parts.push(col(new THREE.SphereGeometry(0.028, 10, 8).translate(0, 1.08 - i * 0.13, 0.27 - i * 0.02 + (i === 0 ? -0.02 : 0)), '#1a1a1a'));
  parts.push(col(new THREE.ConeGeometry(0.035, 0.24, 14).rotateX(Math.PI / 2).translate(0, 1.38, 0.3), '#e8731c'));
  parts.push(col(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 32).translate(0, 1.55, 0), '#141414'), col(new THREE.CylinderGeometry(0.15, 0.16, 0.26, 32).translate(0, 1.69, 0), '#141414'), col(new THREE.CylinderGeometry(0.162, 0.162, 0.05, 32).translate(0, 1.59, 0), '#c0131c'));
  parts.push(col(new THREE.TorusGeometry(0.2, 0.05, 12, 32).rotateX(Math.PI / 2).translate(0, 1.2, 0), '#c0131c'));
  for (let i = 0; i < 4; i++) parts.push(col(new THREE.TorusGeometry(0.2, 0.052, 6, 32, 0.12).rotateX(Math.PI / 2).rotateY(i * 1.4).translate(0, 1.2, 0), '#f5f0e6'));
  parts.push(col(new THREE.BoxGeometry(0.1, 0.36, 0.035).rotateZ(0.12).translate(0.13, 1.02, 0.22), '#c0131c'));
  for (const y of [0.92, 0.99, 1.06]) parts.push(col(new THREE.BoxGeometry(0.104, 0.025, 0.04).rotateZ(0.12).translate(0.13 - (1.02 - y) * 0.12, y, 0.222), '#f5f0e6'));
  for (const q of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.012, 0.018, 0.55, 6).translate(0, 0.27, 0).rotateZ(-q * 1.05).translate(q * 0.24, 1.02, 0);
    const twig = new THREE.CylinderGeometry(0.007, 0.01, 0.14, 5).translate(0, 0.07, 0).rotateZ(-q * 0.4).translate(q * 0.47, 1.24, 0);
    parts.push(col(arm, '#5a3a22'), col(twig, '#5a3a22'));
  }
  return mergeGeometries(parts)!;
}
const PAPERS: [string, string, string][] = [['#c0131c', '#f1c54a', 'dots'], ['#d8a72a', '#fff3c8', 'stars'], ['#f7f3ea', '#c0131c', 'stripes'], ['#1e6b3a', '#f1c54a', 'dots'], ['#1f4f9a', '#e8eef8', 'stars']];
function paperTexture([base, ink, kind]: [string, string, string]) {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.fillStyle = ink; g.strokeStyle = ink;
    if (kind === 'stripes') { g.lineWidth = 14; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 256, 256); g.stroke(); } }
    else for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * 32 + (y % 2) * 16 + 8; const cy = y * 32 + 16; if (kind === 'dots') { g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); } else { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? 3 : 8; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.fill(); } }
  }, [1, 1]);
}
/** Груда подарков: коробки в обёртке, ленты крест-накрест, банты сверху. */
function gifts(x: number, z: number, n: number, byPaper: Geo[][], ribbons: Geo[], s: Sets, salt: number) {
  for (let i = 0; i < n; i++) {
    const w = 0.2 + rand(salt + i) * 0.22; const h = 0.14 + rand(salt + i + 7) * 0.22; const d = 0.2 + rand(salt + i + 9) * 0.18;
    const a = (i / n) * Math.PI * 2 + rand(salt) * 3; const rr = i === 0 ? 0 : 0.18 + rand(salt + i + 3) * 0.12; const stack = i === n - 1 && n > 3;
    const px = x + Math.cos(a) * rr; const pz = z + Math.sin(a) * rr; const py = stack ? 0.3 : 0; const yaw = rand(salt + i + 11) * 3;
    const m = new THREE.Matrix4().compose(new V(px, py + h / 2, pz), new THREE.Quaternion().setFromAxisAngle(_up, yaw), new V(1, 1, 1));
    byPaper[(salt + i) % PAPERS.length].push(new RoundedBoxGeometry(w, h, d, 2, 0.012).applyMatrix4(m));
    ribbons.push(new THREE.BoxGeometry(w + 0.008, h + 0.008, 0.035).applyMatrix4(m), new THREE.BoxGeometry(0.035, h + 0.009, d + 0.008).applyMatrix4(m));
    s.bow.add(new THREE.Matrix4().compose(new V(px, py + h + 0.02, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.25, 0, yaw)), new V(1.3, 1.3, 1.3)), new THREE.Color(PAPERS[(salt + i) % PAPERS.length][1] === '#c0131c' ? '#c0131c' : '#d9a520'));
  }
}

function snowflakeTexture() {
  return canvasTexture(256, 256, (g) => {
    g.translate(128, 128); g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate((i * Math.PI) / 3); g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -116); g.stroke();
      g.lineWidth = 8; for (const [y, l] of [[-46, 30], [-78, 24], [-100, 14]]) { g.beginPath(); g.moveTo(-l, y - l * 0.8); g.lineTo(0, y); g.lineTo(l, y - l * 0.8); g.stroke(); }
      g.restore();
    }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill();
  });
}
/** Красное полотно «С Новым годом!» с золотой каймой и снежинками. */
function bannerTexture() {
  return canvasTexture(1536, 320, (g) => {
    const q = g.createLinearGradient(0, 0, 0, 320); q.addColorStop(0, '#d01722'); q.addColorStop(0.5, '#a90f18'); q.addColorStop(1, '#7d0a12'); g.fillStyle = q; g.fillRect(0, 0, 1536, 320);
    for (let i = 0; i < 1536; i += 4) { g.fillStyle = `rgba(0,0,0,${0.03 + (i % 12 === 0 ? 0.04 : 0)})`; g.fillRect(i, 0, 2, 320); }
    g.strokeStyle = '#e8c15a'; g.lineWidth = 10; g.strokeRect(16, 16, 1504, 288); g.lineWidth = 3; g.strokeRect(32, 32, 1472, 256);
    g.save(); g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(60,0,0,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.textAlign = 'center'; g.font = `italic 800 150px ${FONT}`; g.fillText('С Новым годом!', 768, 212); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round';
    for (const [x, y, s] of [[120, 100, 1], [1416, 100, 1], [230, 235, 0.55], [1305, 235, 0.55], [95, 245, 0.4], [1440, 245, 0.4]]) { g.save(); g.translate(x, y); g.scale(s, s); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -62); g.moveTo(-16, -40); g.lineTo(0, -26); g.lineTo(16, -40); g.stroke(); } g.restore(); }
  });
}
/** Изморозь и снежинки по краям витрины. */
function frostTexture() {
  return canvasTexture(1024, 512, (g) => {
    g.clearRect(0, 0, 1024, 512);
    const fade = g.createLinearGradient(0, 0, 0, 512); fade.addColorStop(0, 'rgba(255,255,255,.55)'); fade.addColorStop(0.16, 'rgba(255,255,255,0)'); fade.addColorStop(0.8, 'rgba(255,255,255,0)'); fade.addColorStop(1, 'rgba(255,255,255,.75)');
    g.fillStyle = fade; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const x = rand(i) * 1024; const y = rand(i + 50) < 0.5 ? 30 + rand(i + 9) * 110 : 360 + rand(i + 9) * 130; const s = 0.25 + rand(i + 3) * 0.5;
      g.save(); g.translate(x, y); g.scale(s, s); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -60); g.moveTo(-14, -38); g.lineTo(0, -24); g.lineTo(14, -38); g.stroke(); } g.restore();
    }
  }, [3, 1]);
}

function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, b: Batch) {
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    b.m.forEach((x, i) => { m.setMatrixAt(i, x); m.setColorAt(i, b.c[i]); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, b]);
}
function Inst({ b, geo, children, shadow }: { b: Batch; geo: Geo; children: React.ReactNode; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useInstances(ref, b);
  if (!b.m.length) return null;
  return <instancedMesh ref={ref} args={[geo, undefined, b.m.length]} castShadow={shadow} receiveShadow>{children}</instancedMesh>;
}

export const Holiday = memo(function Holiday({ layout, quality }: { layout: Layout; quality: Quality }) {
  const fine = quality !== 'low';
  const { width: w, height: h } = layout;
  const door = layout.entrance ? layout.entrance.x + layout.entrance.width / 2 : w / 2;
  const built = useMemo(() => {
    seed = 7;
    const s = sets();
    // 1. Гирлянды по верху стен, провисают между опорами
    const pad = 0.1;
    for (const [a, b, n] of [[new V(0.3, CEIL - 0.22, pad), new V(w - 0.3, CEIL - 0.22, pad), Math.round(w / 2.2)], [new V(pad, CEIL - 0.22, 0.3), new V(pad, CEIL - 0.22, h - 0.3), Math.round(h / 2.2)], [new V(w - pad, CEIL - 0.22, 0.3), new V(w - pad, CEIL - 0.22, h - 0.3), Math.round(h / 2.2)]] as const) {
      const list = swags(a, b, n, 0.2); list.forEach((c) => garland(s, c, { thick: 0.13, bulbs: 14, balls: 1, fine }));
      for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); const out = p.x < 1 ? new V(1, 0, 0) : p.x > w - 1 ? new V(-1, 0, 0) : new V(0, 0, 1); s.bow.add(aim(p.clone().addScaledVector(out, 0.07).add(new V(0, -0.02, 0)), new V(0, 1, 0), 2.6, Math.atan2(out.x, out.z)), new THREE.Color('#c0131c')); }
    }
    // 2. Над стеллажами: гирлянда по верхнему краю с обеих сторон, бант через каждые ~1,6 м
    for (const rk of layout.racks) {
      if (rk.style === 'produce') {
        const front = rk.depth / 2 + 0.05;
        for (const sd of rk.turned ? [1, -1] : [1]) {
          const loc = (x: number, y: number) => { const v = new V(x, y, sd * front); return rk.turned ? new V(rk.x + v.z, y, rk.z - v.x) : new V(rk.x + x, y, rk.z + v.z); };
          const n = Math.max(1, Math.round(rk.len / 1.1));
          for (let i = 0; i < n; i++) { const x0 = -rk.len / 2 + (i * rk.len) / n; const x1 = -rk.len / 2 + ((i + 1) * rk.len) / n; garland(s, new THREE.QuadraticBezierCurve3(loc(x0, 0.6), loc((x0 + x1) / 2, 0.46), loc(x1, 0.6)), { thick: 0.085, bulbs: 13, fine }); s.bow.add(aim(loc(x0, 0.6).add(new V(0, 0, 0)), new V(0, 1, 0), 1.5, rk.turned ? Math.PI / 2 * sd : sd > 0 ? 0 : Math.PI), new THREE.Color('#c0131c')); }
        }
        continue;
      }
      for (const sd of [1, -1]) {
        const loc = (x: number, y: number) => (rk.turned ? new V(rk.x + sd * 0.09, y, rk.z - x) : new V(rk.x + x, y, rk.z + sd * 0.09));
        const n = Math.max(1, Math.round(rk.len / 1.6));
        for (let i = 0; i < n; i++) {
          const x0 = -rk.len / 2 + (i * rk.len) / n; const x1 = -rk.len / 2 + ((i + 1) * rk.len) / n;
          garland(s, new THREE.QuadraticBezierCurve3(loc(x0, RACK_H + 0.2), loc((x0 + x1) / 2, RACK_H + 0.02), loc(x1, RACK_H + 0.2)), { thick: 0.095, bulbs: 13, balls: 0.8, fine });
          const yaw = rk.turned ? (sd > 0 ? Math.PI / 2 : -Math.PI / 2) : sd > 0 ? 0 : Math.PI;
          s.bow.add(aim(loc(x0, RACK_H + 0.2).add(rk.turned ? new V(sd * 0.04, 0, 0) : new V(0, 0, sd * 0.04)), new V(0, 1, 0), 2.4, yaw), new THREE.Color('#c0131c'));
        }
      }
    }
    // 3. Колонны: спираль из хвои с огоньками и венок с бантом
    for (const d of layout.decor) {
      if (d.kind !== 'column') continue;
      const pts: THREE.Vector3[] = []; for (let i = 0; i <= 80; i++) { const t = i / 80; const a = t * Math.PI * 2 * 3.2; pts.push(new V(d.x + Math.cos(a) * 0.36, 0.55 + t * 2.55, d.z + Math.sin(a) * 0.36)); }
      garland(s, new THREE.CatmullRomCurve3(pts), { thick: 0.09, bulbs: 12, balls: 1.5, fine });
      for (const [ox, oz, yaw] of [[0, 0.33, 0], [0, -0.33, Math.PI]] as const) {
        const c = new V(d.x + ox, 2.25, d.z + oz); const ring: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push(c.clone().add(new V(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0))); }
        garland(s, new THREE.CatmullRomCurve3(ring, true), { thick: 0.07, bulbs: 14, balls: 6, fine });
        s.bow.add(aim(c.clone().add(new V(0, 0.2, oz > 0 ? 0.05 : -0.05)), new V(0, 1, 0), 2.2, yaw), new THREE.Color('#c0131c'));
      }
    }
    // 4. Кассы: гирлянда вдоль переднего края
    for (const c of layout.counters) {
      const z0 = c.z - c.len / 2; const z1 = c.z + c.len / 2; const x = c.x - 0.36;
      swags(new V(x, 0.86, z0 + 0.1), new V(x, 0.86, z1 - 0.1), 3, 0.1).forEach((cv) => garland(s, cv, { thick: 0.06, bulbs: 10, fine }));
      s.bow.add(aim(new V(x - 0.04, 0.84, c.z), new V(0, 1, 0), 1.6, -Math.PI / 2), new THREE.Color('#c0131c'));
    }
    // 5. Ёлки
    const trees = layout.decor.filter((d) => d.kind === 'tree');
    trees.forEach((t, i) => tree(s, t.x, t.z, 2.55 + (i % 2) * 0.25, fine));
    // 6. Огоньки под потолком: ряды нитей поперёк зала
    for (let z = 1.6; z < h - 0.8; z += 2.35) { const n = Math.round(w / 0.22); for (let i = 0; i < n; i++) { const t = i / n; const x = 0.4 + t * (w - 0.8); const sag = Math.abs(Math.sin(t * Math.PI * Math.round(w / 4))) * 0.12; s.bulb.add(new THREE.Matrix4().makeTranslation(x, CEIL - 0.06 - sag, z + Math.sin(i) * 0.02), WARM[i % WARM.length]); } }
    // 7. Снежинки на нитях над проходами
    for (let i = 0; i < 70; i++) {
      const x = 1 + rand(i * 3) * (w - 2); const z = 1 + rand(i * 3 + 1) * (h - 2.5); const y = 2.7 + rand(i * 3 + 2) * 0.6;
      s.flake.add(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, rand(i) * 6), new V(1, 1, 1).multiplyScalar(0.25 + rand(i + 9) * 0.25)), new THREE.Color('#ffffff'));
    }
    // 8. Подарки
    const byPaper: Geo[][] = PAPERS.map(() => []); const ribbons: Geo[] = [];
    layout.decor.filter((d) => d.kind === 'gifts').forEach((d, i) => gifts(d.x, d.z, 4 + (i % 2), byPaper, ribbons, s, i * 31 + 3));
    trees.forEach((t, i) => gifts(t.x, t.z + 0.35, 3, byPaper, ribbons, s, i * 17 + 101));
    const papers = byPaper.map((list) => (list.length ? mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))! : null));
    const ribbon = ribbons.length ? mergeGeometries(ribbons.map((g) => (g.index ? g.toNonIndexed() : g)))! : null;
    return { s, papers, ribbon, trees };
  }, [layout, w, h, fine]);

  const geo = useMemo(() => ({
    tuft: new THREE.ConeGeometry(0.02, 0.09, 4, 1).translate(0, 0.045, 0),
    bulb: new THREE.SphereGeometry(0.022, 8, 6),
    ball: new THREE.SphereGeometry(0.035, 20, 14),
    bow: bowGeo(),
    flake: new THREE.PlaneGeometry(1, 1),
    star: starGeo(),
    snowman: snowmanGeo(),
    trunk: new THREE.CylinderGeometry(0.06, 0.08, 0.4, 10).translate(0, 0.2, 0),
    core: new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, 0.5, 0),
  }), []);
  const tex = useMemo(() => ({ flake: snowflakeTexture(), banner: bannerTexture(), frost: frostTexture(), papers: PAPERS.map(paperTexture), shadow: shadowTexture() }), []);
  useEffect(() => () => { Object.values(geo).forEach((g) => g.dispose()); tex.flake.dispose(); tex.banner.dispose(); tex.frost.dispose(); tex.shadow.dispose(); tex.papers.forEach((t) => t.dispose()); }, [geo, tex]);
  useEffect(() => () => { built.papers.forEach((g) => g?.dispose()); built.ribbon?.dispose(); }, [built]);
  const { s } = built;
  const snowmen = layout.decor.filter((d) => d.kind === 'snowman');
  const blobs = [...built.trees.map((t) => [t.x, t.z, 2.2] as const), ...snowmen.map((d) => [d.x, d.z, 1.4] as const)];
  const lit = built.trees.slice(0, 4);

  return (
    <group>
      {/* Хвоя: слегка блестит, как пластик дорогих гирлянд */}
      <Inst b={s.tuft} geo={geo.tuft} shadow={false}><meshStandardMaterial roughness={0.55} /></Inst>
      {/* Огоньки: цвет больше 1, их подхватывает bloom */}
      <Inst b={s.bulb} geo={geo.bulb}><meshBasicMaterial /></Inst>
      <Inst b={s.ball} geo={geo.ball} shadow><meshStandardMaterial metalness={1} roughness={0.18} /></Inst>
      <Inst b={s.bow} geo={geo.bow} shadow><meshPhysicalMaterial roughness={0.42} sheen={1} sheenRoughness={0.4} sheenColor="#ff9a9a" /></Inst>
      <Inst b={s.flake} geo={geo.flake}><meshStandardMaterial map={tex.flake} alphaTest={0.5} side={THREE.DoubleSide} emissive="#dfefff" emissiveMap={tex.flake} emissiveIntensity={0.6} roughness={0.3} /></Inst>
      {built.trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh geometry={geo.trunk} castShadow><meshStandardMaterial color="#4a2f1c" roughness={0.9} /></mesh>
          {/* тёмная сердцевина: сквозь хвою не видно зал */}
          <mesh geometry={geo.core} position-y={0.32} scale={[(2.55 + (i % 2) * 0.25) * 0.3, 2.55 + (i % 2) * 0.25 - 0.4, (2.55 + (i % 2) * 0.25) * 0.3]} castShadow><meshStandardMaterial color="#0f2a14" roughness={1} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={geo.star} position-y={2.55 + (i % 2) * 0.25 + 0.1}><meshStandardMaterial color="#ffd35a" metalness={1} roughness={0.25} emissive="#ffb21a" emissiveIntensity={2.2} /></mesh>
        </group>
      ))}
      {snowmen.map((d) => <mesh key={d.i} geometry={geo.snowman} position={[d.x, 0, d.z]} rotation-y={-0.5} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.85} /></mesh>)}
      {built.papers.map((g, i) => g && <mesh key={i} geometry={g} castShadow receiveShadow><meshStandardMaterial map={tex.papers[i]} roughness={0.45} /></mesh>)}
      {built.ribbon && <mesh geometry={built.ribbon} castShadow><meshStandardMaterial color="#d9a520" metalness={1} roughness={0.32} /></mesh>}
      {/* Мягкие пятна тени под ёлками и снеговиком */}
      {blobs.map(([x, z, d], i) => <mesh key={i} position={[x, 0.004, z]} rotation-x={-Math.PI / 2}><planeGeometry args={[d, d]} /><meshBasicMaterial map={tex.shadow} transparent depthWrite={false} opacity={0.75} /></mesh>)}
      {/* Тёплый свет от ёлок, без теней: дёшево */}
      {lit.map((t, i) => <pointLight key={i} position={[t.x, 2.3, t.z]} color="#ffb766" intensity={2.5} distance={5} decay={2} />)}
      {/* Баннер над главным проходом, лицом ко входу, в рамке из хвои */}
      <group position={[layout.spawn.x + Math.sin(layout.spawn.yaw) * -9, 3.0, layout.spawn.z + Math.cos(layout.spawn.yaw) * -9]} rotation-y={layout.spawn.yaw}>
        <mesh><planeGeometry args={[4.6, 0.96]} /><meshStandardMaterial map={tex.banner} roughness={0.6} side={THREE.DoubleSide} emissive="#ffffff" emissiveMap={tex.banner} emissiveIntensity={0.35} /></mesh>
        <Frame w={4.6} h={0.96} fine={fine} />
      </group>
      {/* Изморозь на стекле витрины */}
      <mesh position={[(door + 1.4 + w) / 2, 1.75, h - 0.06]} rotation-y={Math.PI}><planeGeometry args={[w - door - 1.4, 3.4]} /><meshBasicMaterial map={tex.frost} transparent depthWrite={false} /></mesh>
    </group>
  );
});

/** Хвойная рамка баннера: отдельный маленький набор, чтобы не тянуть координаты баннера в общий. */
function Frame({ w, h, fine }: { w: number; h: number; fine: boolean }) {
  const s = useMemo(() => {
    seed = 999; const q = sets(); const a = w / 2 + 0.03; const b = h / 2 + 0.03;
    for (const [p0, p1] of [[new V(-a, b, 0.03), new V(a, b, 0.03)], [new V(-a, -b, 0.03), new V(a, -b, 0.03)], [new V(-a, -b, 0.03), new V(-a, b, 0.03)], [new V(a, -b, 0.03), new V(a, b, 0.03)]] as const) garland(q, new THREE.LineCurve3(p0, p1), { thick: 0.08, bulbs: 12, balls: 1.2, fine });
    for (const x of [-a, 0, a]) q.bow.add(aim(new V(x, b + 0.02, 0.1), new V(0, 1, 0), 2.6), new THREE.Color('#c0131c'));
    return q;
  }, [w, h, fine]);
  const geo = useMemo(() => ({ tuft: new THREE.ConeGeometry(0.02, 0.09, 4, 1).translate(0, 0.045, 0), bulb: new THREE.SphereGeometry(0.016, 8, 6), ball: new THREE.SphereGeometry(0.035, 16, 12), bow: bowGeo() }), []);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  return (
    <>
      <Inst b={s.tuft} geo={geo.tuft}><meshStandardMaterial roughness={0.55} /></Inst>
      <Inst b={s.bulb} geo={geo.bulb}><meshBasicMaterial /></Inst>
      <Inst b={s.ball} geo={geo.ball}><meshStandardMaterial metalness={1} roughness={0.18} /></Inst>
      <Inst b={s.bow} geo={geo.bow}><meshPhysicalMaterial roughness={0.42} sheen={1} sheenRoughness={0.4} sheenColor="#ff9a9a" /></Inst>
    </>
  );
}
