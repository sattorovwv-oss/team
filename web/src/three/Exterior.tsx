import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { type Layout, entranceX } from './layout';
import { canvasTexture } from './textures';
import { rand } from './visuals';

// Улица перед магазином «Дастрас»: гранитный фасад, вывеска, арка из шаров, ёлки в кадках, баннер, снег.
// Покупатель появляется здесь и заходит в открытые двери. Неподвижное склеено в несколько мешей.
const V = THREE.Vector3;
type Geo = THREE.BufferGeometry;
const FONT = '"Rubik Variable", sans-serif';
const GREEN = '#36b21c';
const RED = '#e3262b';

const flat = (g: Geo) => (g.index ? g.toNonIndexed() : g);
/** Окрашивает вершины: одна склейка на много цветов. */
function paint(g: Geo, c: string | THREE.Color) {
  const k = new THREE.Color(c); const n = g.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return flat(g);
}
const join = (list: Geo[], keep: string[]) => mergeGeometries(list.map((g) => { const x = flat(g); for (const k of Object.keys(x.attributes)) if (!keep.includes(k)) x.deleteAttribute(k); return x; }))!;
/** Плоскость, где рисунок повторяется по метрам. */
function tiled(w: number, h: number, tw: number, th: number) {
  const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tw), uv.getY(i) * (h / th));
  return g;
}
/** Коробка с повтором рисунка по метрам на всех гранях. */
function tiledBox(w: number, h: number, d: number, t: number) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const face = Math.floor(i / 4); const [a, b] = face < 2 ? [d, h] : face < 4 ? [w, d] : [w, h]; uv.setXY(i, uv.getX(i) * (a / t), uv.getY(i) * (b / t)); }
  return g;
}

// ---------- рисунки ----------
const granite = () => canvasTexture(512, 512, (g) => {
  const q = g.createLinearGradient(0, 0, 512, 512); q.addColorStop(0, '#a29e99'); q.addColorStop(1, '#928e8a'); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = rand(i); g.fillStyle = v < 0.45 ? 'rgba(30,28,27,.55)' : v < 0.8 ? 'rgba(200,196,190,.5)' : 'rgba(120,96,88,.45)'; const s = 1 + rand(i + 7) * 3; g.fillRect(rand(i + 1) * 512, rand(i + 2) * 512, s, s); }
  g.strokeStyle = 'rgba(25,24,23,.65)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
});
/** Мокрая плитка тротуара с подтаявшим снегом. */
const pavement = () => canvasTexture(1024, 1024, (g) => {
  g.fillStyle = '#5d5c5e'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const t = 55 + rand(x * 9 + y) * 22; g.fillStyle = `rgb(${t + 8},${t + 6},${t + 10})`; g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124); }
  for (let i = 0; i < 110; i++) { const x = rand(i) * 1024; const y = rand(i + 500) * 1024; const r = 8 + rand(i + 900) * 34; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(246,248,252,.85)'); q.addColorStop(0.6, 'rgba(236,240,247,.6)'); q.addColorStop(1, 'rgba(236,240,247,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * (0.4 + rand(i + 3) * 0.6), rand(i + 4) * 3, 0, 7); g.fill(); }
}, [1, 1]);
/** Маска снега для плитки: где белое — снег матовый, где тёмное — мокрый блеск. */
const pavementRough = () => canvasTexture(1024, 1024, (g) => {
  g.fillStyle = '#1e1e1e'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 110; i++) { const x = rand(i) * 1024; const y = rand(i + 500) * 1024; const r = 8 + rand(i + 900) * 34; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * (0.4 + rand(i + 3) * 0.6), rand(i + 4) * 3, 0, 7); g.fill(); }
}, [1, 1]);
/** Окно с тёплым светом внутри: лампы, силуэты, отражение. */
const windowTexture = (bright: boolean) => canvasTexture(256, 512, (g) => {
  const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, bright ? '#f2c37a' : '#2b2b33'); q.addColorStop(0.5, bright ? '#c9803e' : '#3c3a40'); q.addColorStop(1, bright ? '#6b3b1c' : '#242329'); g.fillStyle = q; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < (bright ? 14 : 5); i++) { const x = rand(i) * 256; const y = 20 + rand(i + 3) * (bright ? 120 : 400); const r = bright ? 14 : 8; const c = g.createRadialGradient(x, y, 0, x, y, r * 3); c.addColorStop(0, 'rgba(255,240,200,1)'); c.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = c; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
  if (bright) for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(40,24,14,.5)'; g.fillRect(rand(i + 40) * 230, 300 + rand(i) * 80, 18, 140); }
  const s = g.createLinearGradient(0, 0, 256, 512); s.addColorStop(0.2, 'rgba(255,255,255,0)'); s.addColorStop(0.32, 'rgba(255,255,255,.12)'); s.addColorStop(0.4, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 256, 512);
});

/** Знак магазина: апельсин в зелёной ладони-тележке. Нарисован заново, без чужих логотипов. */
function logo(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const o = g.createRadialGradient(-12, -18, 4, 0, 0, 46); o.addColorStop(0, '#ffb24a'); o.addColorStop(1, '#e86a10'); g.fillStyle = o; g.beginPath(); g.arc(0, -10, 44, 0, 7); g.fill();
  g.fillStyle = '#2f9a1a'; g.beginPath(); g.ellipse(18, -60, 18, 8, -0.5, 0, 7); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(2, -66, 5, 14);
  g.fillStyle = GREEN; g.strokeStyle = '#1f7a12'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-62, 4); g.quadraticCurveTo(-58, 52, -10, 58); g.lineTo(40, 58); g.quadraticCurveTo(58, 56, 62, 34); g.lineTo(66, 10); g.quadraticCurveTo(40, 26, 10, 22); g.quadraticCurveTo(-30, 18, -40, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff'; for (const yy of [30, 42]) g.fillRect(-36, yy, 80, 4);
  g.fillStyle = GREEN; for (const xx of [-18, 34]) { g.beginPath(); g.arc(xx, 72, 9, 0, 7); g.fill(); }
  g.fillRect(-74, -6, 24, 8);
  g.restore();
}
/** Буквы вывески на прозрачном фоне: layer 0 — лицо, 1 — бок букв (темнее). */
const signLetters = (side: boolean) => canvasTexture(2048, 512, (g) => {
  g.clearRect(0, 0, 2048, 512); g.textAlign = 'left';
  g.font = `900 92px ${FONT}`; g.fillStyle = side ? '#8a1015' : RED; g.fillText('МАҒОЗАИ ХӮРОКВОРӢ', 640, 118);
  g.font = `900 318px ${FONT}`; g.lineJoin = 'round';
  if (!side) { g.strokeStyle = '#ffffff'; g.lineWidth = 22; g.strokeText('дастрас', 470, 410); }
  const q = g.createLinearGradient(0, 160, 0, 420); q.addColorStop(0, side ? '#14550b' : '#5fd43a'); q.addColorStop(1, side ? '#0f430a' : '#2c9c16');
  g.fillStyle = q; g.fillText('дастрас', 470, 410);
  if (!side) logo(g, 250, 290, 2.6); else { g.globalAlpha = 0.9; logo(g, 250, 290, 2.6); }
});
const billboardTexture = () => canvasTexture(1024, 640, (g) => {
  const q = g.createLinearGradient(0, 0, 1024, 640); q.addColorStop(0, '#4ec82a'); q.addColorStop(1, '#1f8f15'); g.fillStyle = q; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 30; g.beginPath(); g.arc(1024, 0, 120 + i * 40, 0, 7); g.stroke(); }
  logo(g, 175, 175, 1.25);
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `700 40px ${FONT}`; g.fillText('СУПЕРМАРКЕТИ', 300, 140);
  g.font = `italic 900 132px ${FONT}`; g.fillText('Дастрас', 270, 255);
  g.textAlign = 'center'; g.font = `900 92px ${FONT}`; g.fillText('БА НАЗДИКӢ', 512, 430); g.font = `900 66px ${FONT}`; g.fillText('КУШОДА МЕШАВЕМ!', 512, 528);
});
const roundDot = () => canvasTexture(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });

// ---------- экземпляры ----------
class Batch { m: THREE.Matrix4[] = []; c: THREE.Color[] = []; add(m: THREE.Matrix4, c: THREE.Color | string) { this.m.push(m); this.c.push(new THREE.Color(c)); } }
function Inst({ b, geo, children, shadow }: { b: Batch; geo: Geo; children: React.ReactNode; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    b.m.forEach((x, i) => { m.setMatrixAt(i, x); m.setColorAt(i, b.c[i]); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere();
  }, [b]);
  if (!b.m.length) return null;
  return <instancedMesh ref={ref} args={[geo, undefined, b.m.length]} castShadow={shadow} receiveShadow>{children}</instancedMesh>;
}
const up = new V(0, 1, 0);
const at = (p: THREE.Vector3, s: number | THREE.Vector3 = 1, q = new THREE.Quaternion()) => new THREE.Matrix4().compose(p, q, typeof s === 'number' ? new V(s, s, s) : s);
const WARM = [new THREE.Color(2.2, 0.35, 0.3), new THREE.Color(0.35, 1.9, 0.45), new THREE.Color(0.45, 0.8, 2.4), new THREE.Color(2.3, 1.7, 0.35), new THREE.Color(2, 1.35, 0.75), new THREE.Color(1.9, 0.5, 1.6)];
const NEEDLE = ['#1d4a24', '#24592b', '#2d6a32', '#18401f'];

/** Ёлка в снегу: пучки хвои, часть сверху присыпана; огоньки и красные шары. */
function snowyTree(I: Record<string, Batch>, x: number, y0: number, z: number, H: number, salt: number) {
  const R = H * 0.36;
  for (let i = 0; i < 1500; i++) {
    const t = Math.pow(rand(salt + i), 0.8); const y = y0 + 0.15 + t * (H - 0.2); const k = 1 - t; const a = rand(salt + i + 3e3) * Math.PI * 2; const rr = R * k * (0.5 + 0.5 * Math.sqrt(rand(salt + i + 6e3))) + 0.02;
    const dir = new V(Math.cos(a), -0.3 - rand(i) * 0.3, Math.sin(a)).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const snow = rand(salt + i + 9e3) < 0.32 + (1 - k) * 0.15;
    I.tuft.add(at(new V(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr), new V(2.3, 1.5 + k * 1.3, 2.3), q), snow ? '#eef2f7' : NEEDLE[i % 4]);
  }
  for (let i = 0; i < 90; i++) { const t = i / 90; const a = t * Math.PI * 2 * 6; const rr = R * (1 - t) * 0.95 + 0.03; I.bulb.add(at(new V(x + Math.cos(a) * rr, y0 + 0.2 + t * (H - 0.3), z + Math.sin(a) * rr)), WARM[i % WARM.length]); }
  for (let i = 0; i < 22; i++) { const t = 0.1 + rand(salt + i) * 0.8; const a = rand(salt + i + 50) * 6.28; const rr = R * (1 - t) * 0.92 + 0.04; I.ball.add(at(new V(x + Math.cos(a) * rr, y0 + 0.2 + t * (H - 0.3), z + Math.sin(a) * rr), 1.1), i % 3 ? '#b5121b' : '#d4a017'); }
}
function bowGeo() {
  const loop = (q: number) => new THREE.TorusGeometry(0.045, 0.016, 8, 18).scale(1.25, 0.8, 0.45).rotateZ(q * 0.35).translate(q * 0.055, 0.008, 0);
  const tail = (q: number) => new THREE.BoxGeometry(0.03, 0.11, 0.008).translate(0, -0.055, 0).rotateZ(q * 0.32).translate(q * 0.012, -0.012, 0.004);
  return mergeGeometries([loop(-1), loop(1), new THREE.SphereGeometry(0.022, 12, 8).scale(1, 1, 0.7), tail(-1), tail(1)].map(flat))!;
}

function build(D: number, H: number) {
  const I = { tuft: new Batch(), bulb: new Batch(), ball: new Batch(), balloon: new Batch(), bow: new Batch(), icicle: new Batch(), drift: new Batch() };
  const stone: Geo[] = []; const colored: Geo[] = []; const glassHot: Geo[] = []; const glassDark: Geo[] = [];
  const Lp = D - 3.4; const Rp = D + 3.95; // гранитные пилоны по бокам входа
  // Пилоны и верх фасада
  stone.push(tiledBox(1.1, 11, 0.5, 1.6).translate(Lp, 5.5, H + 0.2), tiledBox(1.0, 11, 0.5, 1.6).translate(Rp, 5.5, H + 0.2));
  stone.push(tiled(60, 7.5, 1.6, 1.6).translate(D + 12, 7.25, H + 0.02));
  // Окна второго этажа над вывеской и справа
  for (let x = Rp + 1.2; x < D + 40; x += 2.6) glassDark.push(new THREE.PlaneGeometry(2.0, 2.6).translate(x, 7.6, H + 0.03));
  for (const x of [D - 1.6, D + 0.9, D + 3.0]) glassDark.push(new THREE.PlaneGeometry(1.6, 1.9).translate(x, 8.6, H + 0.03));
  for (let x = Rp + 1.2; x < D + 40; x += 2.6) { colored.push(paint(new RoundedBoxGeometry(2.2, 0.1, 0.32, 2, 0.03).translate(x, 6.25, H + 0.14), '#f1f4f8')); for (let k = 0; k < 9; k++) I.icicle.add(at(new V(x - 1 + k * 0.25, 6.2, H + 0.27), new V(1, 0.6 + rand(x * 9 + k) * 1.2, 1)), '#dfeaf5'); }
  // Соседнее здание слева: витрина с тёплым светом под навесом, второй этаж, снег на карнизе
  const L0 = Lp - 0.55;
  for (let i = 0; i < 6; i++) {
    const x = L0 - 1.35 - i * 2.7;
    glassHot.push(new THREE.PlaneGeometry(2.3, 3.2).translate(x, 1.65, H - 0.4));
    glassDark.push(new THREE.PlaneGeometry(2.3, 2.4).translate(x, 5.3, H - 0.2));
    stone.push(tiledBox(0.42, 7.2, 0.45, 1.6).translate(x - 1.35, 3.6, H - 0.1));
    for (const y of [1.2, 2.45]) colored.push(paint(new THREE.BoxGeometry(2.3, 0.05, 0.06).translate(x, y, H - 0.37), '#16171a'));
    colored.push(paint(new THREE.BoxGeometry(0.05, 3.2, 0.06).translate(x, 1.65, H - 0.37), '#16171a'));
    for (let k = 0; k < 4; k++) colored.push(paint(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14).translate(x - 0.8 + k * 0.55, 3.33, H + 0.4), new THREE.Color(1.8, 1.6, 1.2)));
  }
  colored.push(paint(new THREE.BoxGeometry(18, 0.4, 1.5).translate(L0 - 9, 3.55, H + 0.45), '#3a3836'));
  colored.push(paint(new RoundedBoxGeometry(18, 0.16, 0.5, 2, 0.05).translate(L0 - 9, 6.72, H + 0.1), '#f3f6fa'), paint(new RoundedBoxGeometry(18, 0.12, 1.5, 2, 0.05).translate(L0 - 9, 3.8, H + 0.45), '#f3f6fa'));
  stone.push(tiledBox(18, 0.4, 0.4, 1.6).translate(L0 - 9, 6.45, H - 0.05), tiled(18, 4.2, 1.6, 1.6).translate(L0 - 9, 8.9, H - 0.05));
  for (let k = 0; k < 60; k++) I.icicle.add(at(new V(L0 - 0.3 - k * 0.3, 6.62, H + 0.33), new V(1, 0.7 + rand(k) * 1.6, 1)), '#dfeaf5');
  // Вывеска: белый короб, снежная шапка, сосульки, точечные светильники под ней
  const sx0 = D - 2.85; const sx1 = Rp - 0.5; const sw = sx1 - sx0; const sc = (sx0 + sx1) / 2;
  colored.push(paint(new RoundedBoxGeometry(sw, 1.45, 0.42, 3, 0.04).translate(sc, 4.55, H + 0.28), '#f4f4f2'));
  colored.push(paint(new RoundedBoxGeometry(sw + 0.1, 0.2, 0.5, 3, 0.08).translate(sc, 5.3, H + 0.28), '#f7f9fc'));
  colored.push(paint(new THREE.BoxGeometry(sw, 0.12, 1.1).translate(sc, 3.78, H + 0.55), '#2a2a2c'));
  for (let k = 0; k < 6; k++) colored.push(paint(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14).translate(sx0 + 0.5 + k * (sw - 1) / 5, 3.71, H + 0.9), new THREE.Color(1.8, 1.6, 1.2)));
  for (let k = 0; k < sw / 0.14; k++) I.icicle.add(at(new V(sx0 + 0.05 + k * 0.14, 3.72, H + 1.08), new V(1, 0.5 + rand(k + 200) * 2.2, 1)), '#e2edf7');
  for (let k = 0; k < sw / 0.16; k++) I.icicle.add(at(new V(sx0 + 0.05 + k * 0.16, 3.82, H + 0.5), new V(0.8, 0.5 + rand(k + 400) * 1.3, 0.8)), '#e2edf7');
  // Арка из шаров с хвойной гирляндой и бантами
  const lx = D - 2.05; const rx = D + 2.25; const top = 3.45;
  const arch = new THREE.CurvePath<THREE.Vector3>();
  arch.add(new THREE.LineCurve3(new V(lx, 0.15, H + 0.35), new V(lx, top - 0.3, H + 0.35)));
  arch.add(new THREE.QuadraticBezierCurve3(new V(lx, top - 0.3, H + 0.35), new V(lx, top, H + 0.35), new V(lx + 0.3, top, H + 0.35)));
  arch.add(new THREE.LineCurve3(new V(lx + 0.3, top, H + 0.35), new V(rx - 0.3, top, H + 0.35)));
  arch.add(new THREE.QuadraticBezierCurve3(new V(rx - 0.3, top, H + 0.35), new V(rx, top, H + 0.35), new V(rx, top - 0.3, H + 0.35)));
  arch.add(new THREE.LineCurve3(new V(rx, top - 0.3, H + 0.35), new V(rx, 0.15, H + 0.35)));
  const PAL = ['#f07a1a', '#f4f4f0', '#6cc23a', '#f07a1a', '#f4f4f0', '#3fae2a'];
  const len = arch.getLength(); const n = Math.round(len / 0.2); const p = new V(); const tg = new V(); const side = new V(); const nrm = new V();
  for (let i = 0; i <= n; i++) {
    arch.getPointAt(i / n, p); arch.getTangentAt(i / n, tg); side.set(0, 0, 1); nrm.crossVectors(tg, side).normalize();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + (i % 2) * 0.78; const off = nrm.clone().multiplyScalar(Math.cos(a) * 0.17).addScaledVector(side, Math.sin(a) * 0.17);
      I.balloon.add(at(p.clone().add(off), 0.95 + rand(i * 4 + k) * 0.15, new THREE.Quaternion().setFromAxisAngle(up, rand(i + k) * 6)), PAL[(i + k) % PAL.length]);
    }
    // хвоя и огоньки по внутреннему краю арки
    for (let k = 0; k < 6; k++) { const a = rand(i * 6 + k) * Math.PI * 2; const dir = nrm.clone().multiplyScalar(-1).addScaledVector(side, Math.cos(a)).add(new V(0, Math.sin(a) * 0.5, 0)).normalize(); I.tuft.add(at(p.clone().addScaledVector(nrm, -0.22), new V(1.4, 1.4, 1.4), new THREE.Quaternion().setFromUnitVectors(up, dir)), NEEDLE[k % 4]); }
    I.bulb.add(at(p.clone().addScaledVector(nrm, -0.28).add(new V(0, 0, 0.08 * Math.sin(i)))), WARM[i % WARM.length]);
    I.bulb.add(at(p.clone().addScaledVector(nrm, -0.24).add(new V(0, 0, -0.08))), WARM[(i + 1) % WARM.length]);
  }
  for (const [x, y] of [[lx - 0.05, top - 0.75], [lx + 1.05, top + 0.12], [(lx + rx) / 2 + 0.6, top + 0.12], [rx - 0.9, top + 0.12], [rx + 0.05, top - 0.75]]) I.bow.add(at(new V(x, y, H + 0.6), 4.2), '#c8101c');
  // Кадки с ёлками
  for (const [x, salt] of [[D - 2.95, 11], [D + 3.15, 77]] as const) {
    colored.push(paint(new THREE.CylinderGeometry(0.4, 0.31, 0.68, 4, 1).rotateY(Math.PI / 4).translate(x, 0.34, H + 0.75), '#f2f2ef'));
    colored.push(paint(new THREE.CylinderGeometry(0.43, 0.43, 0.05, 4, 1).rotateY(Math.PI / 4).translate(x, 0.69, H + 0.75), '#e7e7e3'));
    colored.push(paint(new THREE.CylinderGeometry(0.05, 0.06, 0.3, 8).translate(x, 0.8, H + 0.75), '#4a2f1c'));
    I.bow.add(at(new V(x, 0.5, H + 1.06), 3.2), '#c8101c');
    snowyTree(I, x, 0.7, H + 0.75, 2.35, salt);
  }
  // Маленькие заснеженные ёлки у соседнего здания
  for (const [x, z, s] of [[L0 - 13.5, H + 1.2, 2.6], [L0 - 15.2, H + 2.5, 3.0]] as const) snowyTree(I, x, 0, z, s, x * 3);
  // Сугробы вдоль фасада, у пилонов и у баннера
  for (let k = 0; k < 40; k++) { const x = L0 - 16 + k * 0.6; if (Math.abs(x - D) < 3.3) continue; I.drift.add(at(new V(x, 0, H + 0.3 + rand(k) * 0.3), new V(0.7 + rand(k + 1) * 0.5, 0.12 + rand(k + 2) * 0.1, 0.5 + rand(k + 3) * 0.3)), '#f1f4f9'); }
  for (let k = 0; k < 14; k++) I.drift.add(at(new V(D - 9.4 + k * 0.42, 0, H + 2.3 + rand(k) * 0.4), new V(0.5, 0.1 + rand(k + 5) * 0.1, 0.4)), '#f1f4f9');
  return { I, stone: join(stone, ['position', 'normal', 'uv']), colored: join(colored, ['position', 'normal', 'color']), glassHot: join(glassHot, ['position', 'normal', 'uv']), glassDark: join(glassDark, ['position', 'normal', 'uv']), sign: { x: sc, w: sw } };
}

/** Снегопад перед фасадом: точки падают и возвращаются наверх. */
function Snowfall({ D, H }: { D: number; H: number }) {
  const n = 2600;
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = D - 12 + rand(i) * 22; p[i * 3 + 1] = rand(i + 1e3) * 10; p[i * 3 + 2] = H + 0.4 + rand(i + 2e3) * 10; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, [D, H]);
  const dot = useMemo(roundDot, []);
  useEffect(() => () => { geo.dispose(); dot.dispose(); }, [geo, dot]);
  useFrame((st, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute; const t = st.clock.elapsedTime;
    for (let i = 0; i < n; i++) { let y = p.getY(i) - dt * (0.45 + (i % 7) * 0.06); if (y < 0) y += 10; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.8 + i) * dt * 0.1); }
    p.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={dot} size={0.055} transparent depthWrite={false} color="#ffffff" /></points>;
}

export const Exterior = memo(function Exterior({ layout }: { layout: Layout }) {
  const H = layout.height;
  const D = entranceX(layout.entrance ? [layout.entrance] : [], layout.width);
  const b = useMemo(() => build(D, H), [D, H]);
  const tex = useMemo(() => {
    const t = { granite: granite(), pave: pavement(), paveRough: pavementRough(), hot: windowTexture(true), dark: windowTexture(false), face: signLetters(false), side: signLetters(true), board: billboardTexture() };
    t.pave.repeat.set(10, 6); t.paveRough.repeat.set(10, 6);
    return t;
  }, []);
  const geo = useMemo(() => ({
    tuft: new THREE.ConeGeometry(0.02, 0.09, 4, 1).translate(0, 0.045, 0), bulb: new THREE.SphereGeometry(0.022, 8, 6), ball: new THREE.SphereGeometry(0.035, 16, 12),
    balloon: new THREE.SphereGeometry(0.15, 24, 16).scale(1, 1.12, 1), bow: bowGeo(), icicle: new THREE.ConeGeometry(0.018, 0.16, 6, 1).rotateX(Math.PI).translate(0, -0.08, 0), drift: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  }), []);
  useEffect(() => () => { Object.values(tex).forEach((t) => t.dispose()); Object.values(geo).forEach((g) => g.dispose()); }, [tex, geo]);
  useEffect(() => () => { b.stone.dispose(); b.colored.dispose(); b.glassHot.dispose(); b.glassDark.dispose(); }, [b]);
  const signZ = H + 0.5;
  const facadeTarget = useMemo(() => new THREE.Object3D(), []);
  return (
    <group>
      {/* Тротуар: мокрая плитка блестит, где снег — матовая */}
      <mesh rotation-x={-Math.PI / 2} position={[D - 2, 0.002, H + 8]} receiveShadow>
        <planeGeometry args={[34, 16]} />
        <meshPhysicalMaterial map={tex.pave} roughnessMap={tex.paveRough} roughness={1} clearcoat={0.35} clearcoatRoughness={0.25} clearcoatRoughnessMap={tex.paveRough} />
      </mesh>
      <mesh geometry={b.stone} castShadow receiveShadow><meshStandardMaterial map={tex.granite} roughness={0.55} /></mesh>
      <mesh geometry={b.colored} castShadow receiveShadow><meshPhysicalMaterial vertexColors roughness={0.45} clearcoat={0.4} /></mesh>
      <mesh geometry={b.glassHot}><meshStandardMaterial map={tex.hot} emissive="#ffffff" emissiveMap={tex.hot} emissiveIntensity={1.2} roughness={0.1} /></mesh>
      <mesh geometry={b.glassDark}><meshStandardMaterial map={tex.dark} emissive="#ffffff" emissiveMap={tex.dark} emissiveIntensity={0.6} roughness={0.05} metalness={0.2} /></mesh>
      {/* Объёмные буквы: лицевой слой и несколько тёмных слоёв за ним дают толщину */}
      <group position={[b.sign.x, 4.6, signZ]}>
        {[0.06, 0.045, 0.03, 0.015].map((dz) => <mesh key={dz} position-z={dz}><planeGeometry args={[b.sign.w * 0.82, b.sign.w * 0.205]} /><meshStandardMaterial map={tex.side} transparent alphaTest={0.5} roughness={0.5} /></mesh>)}
        <mesh position-z={0.075}><planeGeometry args={[b.sign.w * 0.82, b.sign.w * 0.205]} /><meshStandardMaterial map={tex.face} transparent alphaTest={0.5} roughness={0.35} emissive="#ffffff" emissiveMap={tex.face} emissiveIntensity={0.55} /></mesh>
      </group>
      {/* Рекламный щит слева, слегка наклонён, сверху снег, снизу подсветка */}
      <group position={[D - 6.1, 0, H + 1.9]} rotation-y={0.36} scale={0.9}>
        <mesh position={[0, 1.6, 0]} rotation-x={-0.08} castShadow><boxGeometry args={[4.6, 2.9, 0.12]} /><meshStandardMaterial color="#1f8f15" roughness={0.6} /></mesh>
        <mesh position={[0, 1.6, 0.065]} rotation-x={-0.08}><planeGeometry args={[4.55, 2.85]} /><meshStandardMaterial map={tex.board} roughness={0.5} emissive="#ffffff" emissiveMap={tex.board} emissiveIntensity={0.15} /></mesh>
        <mesh position={[0, 3.09, -0.12]} rotation-x={-0.08}><boxGeometry args={[4.75, 0.14, 0.3]} /><meshStandardMaterial color="#f3f6fa" roughness={0.9} /></mesh>
        {[-1.9, 1.9].map((x) => <group key={x} position={[x, 0, 0.9]}><mesh position-y={0.08}><cylinderGeometry args={[0.07, 0.08, 0.16, 14]} /><meshStandardMaterial color="#222" metalness={1} roughness={0.4} /></mesh><mesh position-y={0.17}><circleGeometry args={[0.06, 14]} /><meshBasicMaterial color={new THREE.Color(1.6, 1.5, 1.2)} /></mesh></group>)}
        <pointLight position={[0, 0.9, 1.1]} color="#fff2d6" intensity={1.2} distance={4} decay={2} />
      </group>
      <Inst b={b.I.balloon} geo={geo.balloon} shadow><meshPhysicalMaterial roughness={0.28} clearcoat={1} clearcoatRoughness={0.06} /></Inst>
      <Inst b={b.I.tuft} geo={geo.tuft}><meshStandardMaterial roughness={0.6} /></Inst>
      <Inst b={b.I.bulb} geo={geo.bulb}><meshBasicMaterial /></Inst>
      <Inst b={b.I.ball} geo={geo.ball}><meshStandardMaterial metalness={1} roughness={0.2} /></Inst>
      <Inst b={b.I.bow} geo={geo.bow} shadow><meshPhysicalMaterial roughness={0.42} sheen={1} sheenRoughness={0.4} sheenColor="#ff9a9a" /></Inst>
      <Inst b={b.I.icicle} geo={geo.icicle}><meshPhysicalMaterial roughness={0.08} transparent opacity={0.85} clearcoat={1} /></Inst>
      <Inst b={b.I.drift} geo={geo.drift} shadow><meshStandardMaterial roughness={0.95} /></Inst>
      {/* Тёплый свет под вывеской и навесом соседнего здания */}
      <pointLight position={[D + 0.1, 3.0, H + 2.2]} color="#ffcf8a" intensity={3} distance={8} decay={2} />
      {/* Рассеянный холодный свет вечерней улицы на фасад */}
      <spotLight position={[D - 1, 9, H + 15]} target={facadeTarget} angle={0.75} penumbra={1} color="#dfe8ff" intensity={130} distance={30} decay={2} />
      <primitive object={facadeTarget} position={[D - 1, 3, H]} />
      <pointLight position={[D - 8, 3.1, H + 0.9]} color="#ffcf8a" intensity={3} distance={7} decay={2} />
      <Snowfall D={D} H={H} />
    </group>
  );
});

