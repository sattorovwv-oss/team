import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type DecorSpot, type Layout, type Rack, RACK_H } from './layout';
import { pennantTexture, bannerTexture, flagTexture, friezeTexture, hangingTexture, ikatTexture, type PosterText, posterTexture, suzaniTexture, weaveTexture } from './tajik';
import { produceGeo } from './produce';
import { tajikProduct } from './goods';
import { useStore } from '../store';
import { canvasTexture } from './textures';
import { rand } from './visuals';

const H = 3.5;
type Geo = THREE.BufferGeometry;

/** Красит всю форму одним цветом или функцией от точки. */
function tint(g: Geo, color: string | ((x: number, y: number, z: number) => string)) {
  const p = g.attributes.position;
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(typeof color === 'string' ? color : color(p.getX(i), p.getY(i), p.getZ(i))).toArray(out, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(out, 3));
}
/** Плоскость, на которой узор повторяется по реальному размеру: tile — сколько метров занимает один рисунок. */
function cloth(w: number, h: number, tw: number, th: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(w / tw)), uv.getY(i) * (h / th));
  return g;
}
/** Четыре стороны столба. */
const wrap = (w: number, d: number, h: number, y: number, tw: number, th: number) => [0, 1, 2, 3].map((i) =>
  cloth(i % 2 ? d : w, h, tw, th).translate(0, y, (i % 2 ? w : d) / 2).rotateY((i * Math.PI) / 2));

const kulcha = () => produceGeo('kulcha', '#cf8c3e', false);
/** Связка на прилавке: чеснок или лук, головки одна под другой. */
const string = (kind: 'garlic' | 'onion', color: string) => Array.from({ length: 8 }, (_, i) => produceGeo(kind, color, false).scale(0.85, 0.85, 0.85).rotateZ((i % 2 ? 1 : -1) * 0.8).translate((i % 2 ? 1 : -1) * 0.028, -0.07 - i * 0.052, 0.03));

const FILL: { color: string[]; r: number; n: number; flat: number }[] = [
  { color: ['#e8851c', '#f09a35', '#d97412'], r: 0.027, n: 80, flat: 0.6 }, { color: ['#2b1a24', '#3a2230', '#20131a'], r: 0.02, n: 110, flat: 0.7 },
  { color: ['#a8672f', '#b97a42', '#8f5424'], r: 0.023, n: 95, flat: 0.55 }, { color: ['#c9a06a', '#b98d55', '#d8b481'], r: 0.03, n: 60, flat: 0.95 },
];
function small(spot: DecorSpot) {
  const solid: Geo[] = [];
  const weave: Geo[] = [];
  const s = spot.i * 37 + 5;
  if (spot.kind === 'jug') {
    const k = 0.9 + rand(s) * 0.25;
    const line = [[0, 0], [0.1, 0], [0.17, 0.12], [0.2, 0.26], [0.16, 0.4], [0.08, 0.5], [0.07, 0.58], [0.1, 0.63], [0.085, 0.64], [0.06, 0.58]].map(([x, y]) => new THREE.Vector2(x, y));
    solid.push(tint(new THREE.LatheGeometry(new THREE.SplineCurve(line).getPoints(34), 22), (x, y, z) => { const a = Math.atan2(z, x); if (y > 0.24 && y < 0.34) return Math.abs(((a * 8) / Math.PI + 8) % 2 - 1) > (y - 0.24) * 10 ? '#f0dcb0' : '#9c4a26'; return (y > 0.345 && y < 0.365) || (y > 0.215 && y < 0.235) ? '#f0dcb0' : '#b5623a'; }));
    for (const q of [-1, 1]) solid.push(tint(new THREE.TorusGeometry(0.075, 0.014, 6, 12, Math.PI).rotateZ(-q * Math.PI / 2).translate(q * 0.1, 0.5, 0), '#a8552f'));
    solid.forEach((g) => g.scale(k, k, k));
  } else {
    weave.push(new THREE.CylinderGeometry(0.25, 0.19, 0.34, 22, 1, true).translate(0, 0.17, 0));
    weave.push(new THREE.TorusGeometry(0.25, 0.017, 6, 24).rotateX(Math.PI / 2).translate(0, 0.34, 0));
    solid.push(tint(new THREE.CircleGeometry(0.24, 20).rotateX(-Math.PI / 2).translate(0, 0.27, 0), '#5d3a1b'));
    if (spot.kind === 'bread') for (let i = 0; i < 9; i++) {
      const a = i * 2.4; const r = i < 5 ? 0.12 : i < 8 ? 0.08 : 0;
      solid.push(kulcha().rotateX((rand(s + i) - 0.5) * 0.5).rotateZ((rand(s + i + 9) - 0.5) * 0.5).translate(Math.cos(a) * r, 0.29 + i * 0.023, Math.sin(a) * r));
    } else {
      const f = FILL[(spot.fill ?? spot.i) % FILL.length];
      for (let i = 0; i < f.n; i++) {
        const r = Math.sqrt(rand(s + i)) * 0.215; const a = rand(s + i + 300) * 6.28;
        solid.push(tint(new THREE.IcosahedronGeometry(f.r, 1).scale(1.25, f.flat, 1).rotateY(a * 3).rotateX((rand(i + 50) - 0.5) * 0.9), f.color[i % 3]).translate(Math.cos(a) * r, 0.3 + (1 - (r / 0.225) ** 2) * 0.09, Math.sin(a) * r));
      }
    }
  }
  const at = new THREE.Matrix4().makeRotationY(rand(s) * 6).setPosition(spot.x, 0, spot.z);
  for (const g of [...solid, ...weave]) g.applyMatrix4(at);
  return { solid, weave };
}
const flat = (g: Geo) => { const x = g.index ? g.toNonIndexed() : g; return x; };
const join = (list: Geo[], keep: string[]) => {
  if (!list.length) return undefined;
  return mergeGeometries(list.map((g) => { const x = flat(g); for (const k of Object.keys(x.attributes)) if (!keep.includes(k)) x.deleteAttribute(k); return x; }))!;
};

function build(layout: Layout, racks: Rack[]) {
  const { width: w, height: h } = layout;
  const ikat: Geo[] = []; const border: Geo[] = []; const solid: Geo[] = []; const weave: Geo[] = [];
  // Кайма под потолком на трёх стенах
  for (const [x, z, r, len] of [[w / 2, 0.012, 0, w], [0.012, h / 2, Math.PI / 2, h], [w - 0.012, h / 2, -Math.PI / 2, h]]) border.push(cloth(len, 0.52, 1.56, 0.52).rotateY(r).translate(x, H - 0.42, z));
  for (const s of layout.decor) {
    if (s.kind === 'column' || s.kind === 'pilaster') {
      const a = s.kind === 'column' ? 0.46 : 0.6; const d = s.kind === 'column' ? 0.46 : 0.24;
      const at = new THREE.Matrix4().makeRotationY(s.yaw).setPosition(s.x, 0, s.z);
      const parts = [...wrap(a, d, 2.06, 1.5, 0.46, 0.62)]; parts.forEach((g) => ikat.push(g.applyMatrix4(at)));
      wrap(a + 0.05, d + 0.05, 0.34, 2.7, 1.02, 0.34).forEach((g) => border.push(g.applyMatrix4(at)));
      for (const [q, y, t] of [[0.07, 0.235, 0.47], [0.1, 2.52, 0.05], [0.1, 2.89, 0.06], [0.03, 3.21, 0.58]]) solid.push(tint(new THREE.BoxGeometry(a + q, t, d + q), '#e9dcc0').translate(0, y, 0).applyMatrix4(at));
    } else if (s.kind === 'gate') {
      for (const [bw, bh, bd, y, c] of [[0.07, 1.5, 0.5, 0.78, '#eef0f1'], [0.074, 1.2, 0.34, 0.8, '#aeb6bb'], [0.14, 0.05, 0.6, 0.025, '#4a4d52']] as const) solid.push(tint(new THREE.BoxGeometry(bw, bh, bd), c).translate(s.x, y, s.z));
    } else if (s.kind === 'treats') {
      solid.push(tint(new THREE.BoxGeometry(0.8, 1.3, 0.03), '#3a3b40').translate(s.x, 0.65, s.z - 0.19));
      for (const y of [0.12, 0.42, 0.72, 1.02]) solid.push(tint(new THREE.BoxGeometry(0.8, 0.025, 0.36), '#8d9095').translate(s.x, y, s.z));
      for (const q of [-0.4, 0.4]) solid.push(tint(new THREE.BoxGeometry(0.025, 1.3, 0.38), '#3a3b40').translate(s.x + q, 0.65, s.z));
      // Мелочи у кассы: батончики и жвачка рядами
      const tones = ['#c4161c', '#e2b13c', '#1c6fc4', '#12803c', '#8a3fb0', '#e8731c'];
      for (const [k, y] of [0.14, 0.44, 0.74, 1.04].entries()) for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) solid.push(tint(new THREE.BoxGeometry(0.052, 0.1 + (k % 2) * 0.03, 0.09), (_x, yy) => (yy > 0 ? tones[(i + k * 2) % 6] : '#fff3d6')).rotateX(-0.2).translate(s.x - 0.36 + i * 0.0655, y + 0.06, s.z + 0.11 - j * 0.11));
      border.push(cloth(0.8, 0.2, 0.6, 0.2).translate(s.x, 1.4, s.z - 0.17)); solid.push(tint(new THREE.BoxGeometry(0.8, 0.2, 0.02), '#8a5a34').translate(s.x, 1.4, s.z - 0.185));
    } else { const q = small(s); solid.push(...q.solid); weave.push(...q.weave); }
  }
  // Связки чеснока и лука на главном прилавке
  const main = racks.filter((q) => q.style === 'produce' && !q.turned).sort((a, b) => b.z - a.z)[0];
  if (main) for (const [t, kind, c] of [[-0.13, 'garlic', '#efe8dc'], [0.04, 'onion', '#8d2f55'], [0.07, 'onion', '#cf8427']] as const) for (const g of string(kind, c)) solid.push(g.translate(main.x + t * main.len, 0.68, main.z + main.depth / 2 + 0.03));
  for (const r of racks) {
    if (r.style === 'produce' || r.style === 'wood') continue;
    const at = new THREE.Matrix4().makeRotationY(r.turned ? Math.PI / 2 : 0).setPosition(r.x, 0, r.z);
    for (const s of [1, -1]) {
      const face = s === 1 ? 0 : Math.PI;
      border.push(cloth(r.len, 0.16, 0.48, 0.16).rotateY(face).translate(0, RACK_H + 0.105, s * 0.032).applyMatrix4(at)); // козырёк с узором
    }
    solid.push(tint(new THREE.BoxGeometry(r.len, 0.18, 0.05), '#8a5a34').translate(0, RACK_H + 0.105, 0).applyMatrix4(at));
  }
  return { ikat: join(ikat, ['position', 'normal', 'uv']), border: join(border, ['position', 'normal', 'uv']), solid: join(solid, ['position', 'normal', 'color']), weave: join(weave, ['position', 'normal', 'uv']) };
}

type Panel = { at: [number, number, number]; yaw: number; size: [number, number]; key: string; tex: string; make: () => THREE.Texture; both?: boolean };
const POSTERS: PosterText[] = [
  { title: 'НАРХҲОИ\nАРЗОН', sub: 'Низкие цены', kind: 'sale' }, { title: 'АРЗОНИИ\nБОМАЗЗА!', sub: 'Вкусно и недорого', kind: 'taste' },
  { title: 'С НОВЫМ\nГОДОМ!', sub: 'Соли нав муборак!', kind: 'santa' }, { title: 'МАҲСУЛОТИ\nВАТАНӢ', sub: 'Сделано дома', kind: 'local' },
];
function panels(layout: Layout): Panel[] {
  const { width: w, height: h } = layout;
  const door = layout.entrance ? layout.entrance.x + layout.entrance.width / 2 : w / 2;
  const out: Panel[] = [];
  const board = (title: string, sub: string) => () => bannerTexture(title, sub);
  // Стены: вывеска, атлас, сюзане, флаг — по очереди между пилястрами
  const wall = (len: number, put: (t: number) => [number, number], yaw: number, shift: number) => {
    const n = Math.floor(len / 6.5);
    for (let i = 0; i < n; i++) {
      const [x, z] = put(((i + 0.5) * len) / n);
      const k = (i + shift) % 4; const key = `${yaw}-${i}`;
      if (k === 0) out.push({ key, tex: 'brand', at: [x, 2.02, z], yaw, size: [3.6, 0.9], make: board('СУПЕРМАРКЕТИ ТОҶИКИСТОН', 'Хуш омадед!') });
      else if (k === 1) out.push({ key, tex: `suzani${i % 2}`, at: [x, 1.86, z], yaw, size: [1.95, 1.3], make: () => suzaniTexture(i) });
      else if (k === 2) out.push({ key, tex: 'flag', at: [x, 2.0, z], yaw, size: [2.2, 1.1], make: () => flagTexture(false) });
      else for (const q of [-0.75, 0.75]) { const [a, b] = put(((i + 0.5) * len) / n + q); out.push({ key: key + q, tex: `atlas${q}`, at: [a, 1.84, b], yaw, size: [0.9, 1.5], make: () => hangingTexture(q > 0 ? 0 : 1) }); }
    }
  };
  wall(w, (t) => [t, 0.03], 0, 0);
  wall(h, (t) => [0.03, t], Math.PI / 2, 1);
  wall(h, (t) => [w - 0.03, t], -Math.PI / 2, 3);
  // Фасад
  const f = h - 0.11;
  out.push({ key: 'hello', tex: 'hello', at: [door, 3.16, h - 0.32], yaw: Math.PI, size: [2.5, 0.625], make: board('ХУШ ОМАДЕД!', 'Ташаккур барои харид!') });
  for (const q of [-1.9, 1.9]) if (door + q > 0.5) out.push({ key: `flag${q}`, tex: 'banner', at: [door + q, 2.35, h - 0.2], yaw: Math.PI, size: [0.8, 1.6], make: () => flagTexture(true) });
  [4.9, 6.9, 8.9, 25, 27, 29, 31].forEach((q, i) => { const x = door + q; if (x < w - 1) out.push({ key: `p${i}`, tex: `poster${i % 4}`, at: [x, 1.65, f], yaw: Math.PI, size: [1.05, 1.53], make: () => posterTexture(POSTERS[i % 4]) }); });
  // Вывеска над каждой кассой через одну
  layout.counters.forEach((c, i) => { if (i % 2 === 0) for (const yaw of [0, Math.PI]) out.push({ key: `till${i}${yaw}`, tex: 'brand', at: [c.x + 0.9, 2.2, c.z + (yaw ? -0.012 : 0.012)], yaw, size: [1.7, 0.425], make: board('СУПЕРМАРКЕТИ ТОҶИКИСТОН', 'Хуш омадед!') }); });
  // Вымпелы под потолком над главными проходами
  for (const [i, [x, z]] of ([[0.28, 0.58], [0.48, 0.2], [0.48, 0.74], [0.72, 0.48]] as const).entries()) out.push({ key: `c${i}`, tex: 'pennant', at: [w * x, 2.95, h * z], yaw: 0, size: [0.6, 0.96], make: pennantTexture, both: true });
  return out;
}

function Hung({ p, map }: { p: Panel; map: THREE.Texture }) {
  return (
    <mesh position={p.at} rotation-y={p.yaw}>
      <planeGeometry args={p.size} />
      <meshStandardMaterial map={map} roughness={0.85} alphaTest={p.both ? 0.5 : 0} side={p.both ? THREE.DoubleSide : THREE.FrontSide} emissive="#fff" emissiveMap={map} emissiveIntensity={0.14} />
    </mesh>
  );
}

/** Чёрные таблички с названиями на передней доске прилавка — одна текстура на весь прилавок. */
function Names({ rack }: { rack: Rack }) {
  const products = useStore((s) => s.products);
  const W = Math.min(2048, Math.round(rack.len * 270));
  const map = useMemo(() => canvasTexture(W, 44, (g) => {
    g.clearRect(0, 0, W, 44); g.textAlign = 'center'; g.font = '700 25px "Rubik Variable", sans-serif';
    for (const s of rack.slots.filter((q) => q.side === 1)) {
      const p = products.get(s.productId); if (!p) continue;
      const x = (((s.from + s.to) / 2 + rack.len / 2) / rack.len) * W; const t = tajikProduct(p); const tw = Math.min(g.measureText(t).width + 26, ((s.to - s.from) / rack.len) * W - 6);
      g.fillStyle = '#15161a'; g.fillRect(x - tw / 2, 1, tw, 42); g.fillStyle = '#fffdf6'; g.fillText(t, x, 31, tw - 12);
    }
  }), [rack, products, W]);
  useEffect(() => () => map.dispose(), [map]);
  return <group position={[rack.x, 0.68, rack.z]} rotation-y={rack.turned ? Math.PI / 2 : 0}><mesh position-z={rack.depth / 2 + 0.028}><planeGeometry args={[rack.len, 0.16]} /><meshStandardMaterial map={map} transparent roughness={0.7} /></mesh></group>;
}

/** Убранство зала: колонны в атласе, кайма сюзане, флаги, вывески, кувшины и корзины. Стоит неподвижно, рисуется в несколько вызовов. */
export const Decor = memo(function Decor({ layout }: { layout: Layout }) {
  const tex = useMemo(() => ({ ikat: ikatTexture(), border: friezeTexture(), weave: weaveTexture() }), []);
  useMemo(() => { tex.weave.repeat.set(5, 3); }, [tex]);
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const g = useMemo(() => build(layout, layout.racks), [layout]);
  useEffect(() => () => Object.values(g).forEach((x) => x?.dispose()), [g]);
  const list = useMemo(() => panels(layout), [layout]);
  // Одинаковые вывески и флаги берут одну текстуру: память телефона не растёт от их числа
  const maps = useMemo(() => { const m = new Map<string, THREE.Texture>(); for (const p of list) if (!m.has(p.tex)) m.set(p.tex, p.make()); return m; }, [list]);
  useEffect(() => () => maps.forEach((t) => t.dispose()), [maps]);
  return (
    <>
      {g.ikat && <mesh geometry={g.ikat} receiveShadow><meshStandardMaterial map={tex.ikat} roughness={0.8} /></mesh>}
      {g.border && <mesh geometry={g.border} receiveShadow><meshStandardMaterial map={tex.border} roughness={0.8} emissive="#fff" emissiveMap={tex.border} emissiveIntensity={0.1} /></mesh>}
      {g.solid && <mesh geometry={g.solid} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} side={THREE.DoubleSide} /></mesh>}
      {g.weave && <mesh geometry={g.weave} castShadow><meshStandardMaterial map={tex.weave} roughness={0.9} side={THREE.DoubleSide} /></mesh>}
      {layout.racks.filter((r) => r.style === 'produce').map((r) => <Names key={r.id} rack={r} />)}
      {list.map((p) => <Hung key={p.key} p={p} map={maps.get(p.tex)!} />)}
    </>
  );
});
