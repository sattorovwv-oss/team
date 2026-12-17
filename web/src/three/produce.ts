import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Овощи и фрукты. Цвет записан в вершины (переходы, прожилки, пятнышки), поэтому картинки не нужны.
type Size = [number, number, number];
export const PRODUCE: [RegExp, string, string][] = [
  // слово в slug, основной цвет, форма
  [/tarvuz/, '#1f5a24', 'watermelon'], [/qovun/, '#e9b52c', 'melon'], [/^anor/, '#b3212c', 'pomegranate'], [/kashnich/, '#3f8f2c', 'herb'], [/shivit/, '#4f9a3a', 'herb'], [/rayhon/, '#5a2a63', 'herb'], [/sarimsoq/, '#efe8dc', 'garlic'],
  [/zardolu/, '#f5820a', 'dried'], [/mayiz/, '#4a1f33', 'dried'], [/qora-olu/, '#231722', 'dried'], [/bodom/, '#a9662f', 'nut'], [/pista/, '#d8c08f', 'nut'], [/findiq/, '#b06c36', 'hazel'], [/yongoq/, '#c39a62', 'walnut'], [/kulcha|obi-non/, '#cf8c3e', 'kulcha'],
  [/banan/, '#f2cb2c', 'banana'], [/olma/, '#86bd38', 'apple'], [/nok/, '#c6cc4a', 'pear'], [/kivi/, '#7d5a34', 'kiwi'], [/uzum/, '#3b1f47', 'grape'],
  [/pomidor/, '#d93a45', 'tomato'], [/kartoshka/, '#c8a165', 'potato'], [/piyoz/, '#cf8427', 'onion'], [/karam/, '#a9cf78', 'cabbage'],
  [/bodring/, '#2f6b28', 'cucumber'], [/apelsin|mandarin/, '#ee7a0c', 'citrus'], [/limon/, '#f3d22f', 'citrus'], [/qalampir/, '#d01f17', 'pepper'], [/baqlajon/, '#33123f', 'eggplant'],
];
export const PRODUCE_SIZE: Record<string, Size> = {
  ball: [0.12, 0.11, 0.12], apple: [0.12, 0.11, 0.12], tomato: [0.12, 0.11, 0.12], kiwi: [0.11, 0.09, 0.09], citrus: [0.12, 0.115, 0.12], pepper: [0.12, 0.14, 0.12],
  cucumber: [0.24, 0.07, 0.07], eggplant: [0.24, 0.1, 0.1], pear: [0.11, 0.15, 0.11], banana: [0.24, 0.1, 0.16], grape: [0.17, 0.12, 0.14], potato: [0.14, 0.1, 0.11],
  watermelon: [0.27, 0.24, 0.27], melon: [0.28, 0.17, 0.18], pomegranate: [0.11, 0.115, 0.11], herb: [0.17, 0.16, 0.17], garlic: [0.075, 0.075, 0.075], dried: [0.13, 0.05, 0.13], nut: [0.13, 0.045, 0.13], hazel: [0.125, 0.045, 0.125], walnut: [0.13, 0.055, 0.13], kulcha: [0.27, 0.055, 0.27],
  onion: [0.13, 0.13, 0.13], cabbage: [0.24, 0.22, 0.24],
};
export const PRODUCE_ROUGH: Record<string, number> = { tomato: 0.28, pepper: 0.28, eggplant: 0.24, apple: 0.36, citrus: 0.5, grape: 0.42, pear: 0.5, onion: 0.45, cucumber: 0.48, banana: 0.55, kiwi: 0.95, potato: 0.9, cabbage: 0.6, watermelon: 0.26, melon: 0.5, pomegranate: 0.35, herb: 0.75, garlic: 0.55, dried: 0.42, nut: 0.6, hazel: 0.4, walnut: 0.8, kulcha: 0.62 };

const { sin, cos, PI, abs, exp, max, min, sqrt } = Math;
const hash = (a: number, b: number) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => {
  const i = Math.floor(x); const j = Math.floor(y); const f = x - i; const g = y - j;
  const u = f * f * (3 - 2 * f); const v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
const C = (h: string) => new THREE.Color(h);
const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, min(1, max(0, t)));
const bell = (x: number, w: number) => exp(-((x / w) ** 2));

/** Тело вращения: f(угол, доля сверху вниз) → радиус, высота, цвет. Шов по углу не виден: нормали сшиты. */
function body(f: (a: number, v: number) => { r: number; y: number; c: THREE.Color }, nu: number, nv: number) {
  const P: number[] = []; const K: number[] = []; const I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const a = (i / nu) * 2 * PI;
    const o = f(a, j / nv);
    P.push(cos(a) * o.r, o.y, sin(a) * o.r);
    K.push(o.c.r, o.c.g, o.c.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * nu + i; const b = j * nu + ((i + 1) % nu); const c = a + nu; const d = b + nu;
    I.push(a, b, c, c, b, d);
  }
  return finish(P, K, I);
}
function finish(P: number[], K: number[], I: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** Красит готовую форму: снизу вверх от bot к top. */
function paint(src: THREE.BufferGeometry, top: string, bot = top) {
  const g = src.index ? src : src;
  g.deleteAttribute('uv');
  g.computeBoundingBox();
  const { min: lo, max: hi } = g.boundingBox!;
  const p = g.attributes.position;
  const K: number[] = [];
  const a = C(bot); const b = C(top);
  for (let i = 0; i < p.count; i++) { const c = mix(a, b, (p.getY(i) - lo.y) / (hi.y - lo.y || 1)); K.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g;
}
const stem = (h: number, r0: number, r1: number, y: number, lean: number, top: string, bot: string) =>
  paint(new THREE.CylinderGeometry(r1, r0, h, 6, 1).translate(0, h / 2, 0).rotateZ(-lean).translate(0, y, 0), top, bot);
/** Чашелистики: n узких листьев звездой, концы чуть загнуты. */
function sepals(n: number, len: number, wide: number, y: number, curve: (t: number) => number, top: string, bot: string) {
  const P: number[] = []; const K: number[] = []; const I: number[] = [];
  const a = C(bot); const b = C(top);
  for (let i = 0; i < n; i++) {
    const turn = (i / n) * 2 * PI + hash(i, n) * 0.4;
    const base = P.length / 3;
    for (let s = 0; s <= 3; s++) for (const side of [-1, 0, 1]) {
      const t = s / 3;
      const w = side * wide * 0.5 * (s === 3 ? 0.05 : sin(PI * (0.25 + t * 0.6)));
      const x = t * len;
      P.push(cos(turn) * x - sin(turn) * w, y + curve(t) + (side ? 0 : 0.0015), sin(turn) * x + cos(turn) * w);
      const c = mix(a, b, t); K.push(c.r, c.g, c.b);
    }
    for (let s = 0; s < 3; s++) for (const k of [0, 1]) {
      const q = base + s * 3 + k;
      I.push(q, q + 1, q + 3, q + 3, q + 1, q + 4, q, q + 3, q + 1, q + 3, q + 4, q + 1); // две стороны
    }
  }
  return finish(P, K, I);
}

type Shape = (c: THREE.Color, size: Size, nu: number, nv: number, fine: boolean) => THREE.BufferGeometry[];
/** Шар с ямкой у черенка; y отсчитывается от низа. */
const round = (R: number, H: number, dimple: number, lobes = 0, amp = 0) => (a: number, v: number) => {
  const t = v * PI; const s = sin(t);
  const r = R * s * (1 + amp * cos(a * lobes) * s);
  return { r, y: H / 2 + (H / 2) * cos(t) - dimple * H * bell(r, R * 0.32) * (v < 0.5 ? 1 : -0.3) };
};
const lying = (gs: THREE.BufferGeometry[], lift: number) => gs.map((g) => g.rotateZ(PI / 2).translate(0, lift, 0));

/** Горсть сухофруктов или орехов: штучки разного размера, каждая повёрнута по-своему. */
const heap = (n: number, r: number, sx: number, sy: number, rough: number): Shape => (c, [w, h], _nu, _nv, fine) => Array.from({ length: fine ? n : Math.round(n * 0.72) }, (_, i) => {
  const a = i * 2.39996; const q = sqrt((i + 0.4) / n); const R = r * (0.85 + hash(i, 4) * 0.35) * (fine ? 1.04 : 1.25);
  const g = new THREE.IcosahedronGeometry(R, fine ? 1 : 0); const p = g.attributes.position; const K: number[] = []; const dark = c.clone().multiplyScalar(0.5); const light = c.clone().lerp(C('#fff0cf'), 0.28); const own = mix(dark, light, 0.5 + hash(i, 9) * 0.45);
  for (let k = 0; k < p.count; k++) { const x = p.getX(k) / R; const y = p.getY(k) / R; const z = p.getZ(k) / R; const crease = abs(sin(z * 5 + x * 3 + i)) ** 0.6; const b = 1 - rough * (1 - crease) * 0.45; p.setXYZ(k, x * R * sx * b, y * R * sy * b, z * R * b); const col = mix(mix(own, dark, rough * (1 - crease) * 1.3), light, max(0, y) * 0.25); K.push(col.r, col.g, col.b); }
  const n2 = g.attributes.normal; for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3(p.getX(k) / sx ** 2, p.getY(k) / sy ** 2, p.getZ(k)).normalize(); n2.setXYZ(k, v.x, v.y, v.z); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g.rotateX((hash(i, 6) - 0.5) * 1.1).rotateZ((hash(i, 7) - 0.5) * 1.1).rotateY(hash(i, 8) * 6.3).translate(cos(a) * q * w * 0.6, h * (0.3 + 0.5 * (1 - q * q)) , sin(a) * q * w * 0.6);
});

const SHAPES: Record<string, Shape> = {
  dried: heap(22, 0.0185, 1.15, 0.62, 1), nut: heap(30, 0.0115, 1.7, 0.68, 0.45), hazel: heap(32, 0.0125, 1, 1, 0.12), walnut: heap(16, 0.0205, 1.1, 0.96, 0.95),
  watermelon: (c, [w, h], nu, nv) => { const pale = C('#8fbf5a'); const f = round(w / 2, h, 0.03); return [body((a, v) => { const z = abs(sin(a * 5.5 + (noise(a * 3, v * 12) - 0.5) * 1.5)); return { ...f(a, v), c: mix(mix(pale, C('#b9d77f'), noise(a * 9, v * 30) * 0.5), c, z > 0.5 ? 1 : z * 1.1) }; }, max(nu, 40) + 16, nv + 4), stem(0.025, 0.004, 0.003, h * 0.95, 0.6, '#8a8a4a', '#5d6b2c')]; },
  melon: (c, [w, h], nu, nv) => { const deep = C('#b9791a'); return [body((a, v) => { const t = v * PI; const groove = (0.5 + 0.5 * cos(a * 10)) ** 6; return { r: (h / 2) * sin(t) ** 0.85 * (1 - 0.035 * groove), y: (w / 2) * cos(t), c: mix(mix(c, deep, groove * 0.45 + (noise(a * 14, v * 46) > 0.66 ? 0.35 : 0)), C('#f3d678'), noise(a * 3, v * 6) * 0.4) }; }, nu + 14, nv + 8), stem(0.03, 0.006, 0.004, w * 0.49, 0.2, '#a58a4c', '#7c6a34')].map((g) => g.rotateZ(PI / 2).translate(0, h / 2, 0)); },
  pomegranate: (c, [w, h], nu, nv) => { const f = round(w / 2, h * 0.86, 0.02, 6, 0.018); const gold = C('#e0a04a'); return [body((a, v) => ({ ...f(a, v), c: mix(mix(c, c.clone().multiplyScalar(0.65), noise(a * 3, v * 6)), gold, bell(v, 0.2) * 0.5 + noise(a * 2, v * 4 + 8) * 0.3) }), nu, nv), sepals(6, 0.02, 0.014, h * 0.85, (t) => t * 0.02, '#d98a3a', '#a33024')]; },
  garlic: (c, [w, h], nu, nv) => [body((a, v) => { const t = v * PI; const r = (w / 2) * sin(t) ** 0.9 * (1 + 0.08 * cos(a * 8)); return { r: r + 0.004 * bell(v, 0.1) * min(1, v * 12), y: h * 0.36 + h * 0.36 * cos(t) + h * 0.34 * exp(-r / (w * 0.09)) * (v < 0.5 ? 1 : 0), c: mix(c, C('#b890a8'), (0.5 + 0.5 * cos(a * 16)) ** 3 * 0.45) }; }, max(nu, 24), nv + 2)],
  kulcha: (c, [w], nu, nv) => { const R = w / 2; const dark = C('#8f4d18'); const light = C('#ecc07a'); return [body((a, v) => {
    const top = v < 0.72; const q = top ? v / 0.72 : 1 - (v - 0.72) / 0.28; const r = R * q; const rim = bell(q - 0.76, 0.17);
    const stamp = top && q < 0.5 ? max(0, cos(q * 62)) * max(0, cos(a * 16)) : 0; const twist = top && q > 0.52 ? 0.5 + 0.5 * cos(a * 22 + q * 14) : 0;
    return { r, y: top ? 0.018 + 0.034 * rim - 0.003 * stamp : 0, c: mix(mix(mix(c, light, bell(q - 0.5, 0.1) * 0.6 + noise(a * 5, q * 9) * 0.4), dark, stamp * 0.75 + rim * 0.38 * twist + bell(q - 0.86, 0.1) * 0.35), light, q > 0.96 ? 0.35 : 0) }; }, nu * 2, nv + 12)]; },
  herb: (c, [w, h], _nu, _nv, fine) => { const P: number[] = []; const K: number[] = []; const I: number[] = []; const n = fine ? 150 : 64; const thin = c.g > c.r * 2.2 && c.b > 0.035 ? 0.55 : 1;
    for (let i = 0; i < n; i++) { const a = hash(i, 1) * 2 * PI; const u = sqrt(hash(i, 2)); const r = u * w * 0.5; const y = h * (0.45 + 0.55 * (1 - u * u * 0.6)) * (0.75 + 0.25 * hash(i, 3)); const s = (fine ? 0.021 : 0.031) * (0.7 + hash(i, 4) * 0.6); const t = hash(i, 5) * 6.3; const tilt = hash(i, 6) - 0.5; const o = P.length / 3; const x0 = cos(a) * r; const z0 = sin(a) * r;
      for (const [dx, dy] of [[0, 1], [-thin * 0.7, 0.1], [0, -0.7], [thin * 0.7, 0.1]]) { P.push(x0 + (cos(t) * dx + sin(t) * dy * tilt) * s, y + dy * s * 0.75 + abs(dx) * s * 0.3, z0 + (sin(t) * dx - cos(t) * dy * tilt) * s); const col = mix(c.clone().multiplyScalar(0.42), c.clone().lerp(C('#d8f090'), 0.25), (y / h - 0.35) * 1.4 + dy * 0.12); K.push(col.r, col.g, col.b); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const stems = Array.from({ length: fine ? 14 : 7 }, (_, i) => { const a = i * 2.4; return paint(new THREE.CylinderGeometry(0.0022, 0.0028, h * 0.7, 4).rotateZ(0.28).rotateY(a).translate(cos(a) * 0.022, h * 0.34, -sin(a) * 0.022), '#7fae4a', '#c9d9a0'); });
    return [finish(P, K, I), ...stems, paint(new THREE.TorusGeometry(0.026, 0.005, 5, 12).rotateX(PI / 2).translate(0, h * 0.2, 0), '#d8232a')]; },
  ball: (c, [w, h], nu, nv) => { const f = round(w / 2, h, 0.06); return [body((a, v) => ({ ...f(a, v), c: mix(c, C('#ffffff'), 0.12 * noise(a * 2, v * 6)) }), nu, nv)]; },
  tomato: (c, [w, h], nu, nv) => {
    const f = round(w / 2, h, 0.13, 5, 0.025); const deep = c.clone().multiplyScalar(0.72); const pale = C('#e79a4e');
    return [body((a, v) => ({ ...f(a, v), c: mix(mix(c, deep, v * 0.7 + noise(a * 2, v * 5) * 0.3 - 0.1), pale, bell(v, 0.14) * 0.7) }), nu, nv),
      sepals(5, w * 0.3, 0.014, h * 0.885, (t) => t * 0.016 - t * t * 0.014, '#4f8f2d', '#2f6620'), stem(0.018, 0.003, 0.004, h * 0.87, 0.3, '#6b9a3c', '#3c6f24')];
  },
  apple: (c, [w, h], nu, nv) => {
    const R = w / 2; const blush = C('#c9d85f'); const dark = c.clone().multiplyScalar(0.74);
    const f = round(R, h, 0.17);
    return [body((a, v) => { const o = f(a, v); return { r: o.r * (1.02 - 0.16 * v * v), y: o.y, c: mix(mix(dark, c, noise(a * 5, v * 3) + 0.25), blush, bell(v - 0.35, 0.3) * 0.5 * (0.5 + 0.5 * cos(a))) }; }, nu, nv),
      stem(0.026, 0.0018, 0.0026, h * 0.8, 0.28, '#5b4022', '#3f2c18')];
  },
  kiwi: (c, [w, h], nu, nv) => {
    const dark = c.clone().multiplyScalar(0.68); const light = C('#a08050');
    return lying([body((a, v) => { const t = v * PI; return { r: (h / 2) * sin(t) ** 0.82, y: (w / 2) * cos(t), c: mix(mix(dark, light, noise(a * 7, v * 22)), C('#3d2a17'), bell(min(v, 1 - v), 0.07)) }; }, nu, nv)], h / 2);
  },
  citrus: (c, [w, h], nu, nv) => {
    const f = round(w / 2, h, 0.035); const deep = c.clone().multiplyScalar(0.86);
    return [body((a, v) => ({ ...f(a, v), c: mix(deep, c, noise(a * 6, v * 18)) }), nu, nv), paint(new THREE.SphereGeometry(0.0055, 6, 4).scale(1, 0.5, 1).translate(0, h * 0.965, 0), '#5d7a35')];
  },
  pepper: (c, [w, h], nu, nv) => {
    const R = w / 2; const H = h * 0.8; const deep = c.clone().multiplyScalar(0.6);
    return [body((a, v) => {
      const t = v * PI; const groove = (0.5 + 0.5 * cos(a * 4)) ** 5;
      const r = R * sin(t) ** 0.55 * (1 - 0.2 * v) * (1 - 0.13 * groove);
      return { r, y: H / 2 + (H / 2) * Math.sign(cos(t)) * abs(cos(t)) ** 0.75 - 0.14 * H * bell(r, R * 0.4) * (v < 0.5 ? 1 : -0.6), c: mix(c, deep, groove * 0.7 + v * 0.25) };
    }, nu, nv), stem(0.036, 0.009, 0.0065, H * 0.84, 0.22, '#79ab45', '#4a8428')];
  },
  cucumber: (c, [w, h], nu, nv) => {
    const R = h / 2; const H = w / 2; const light = C('#5d9440'); const tip = C('#b7c96c');
    return lying([body((a, v) => { const e = min(v, 1 - v) * 2 * H; return { r: R * sqrt(1 - max(0, 1 - e / (R * 1.5)) ** 2) * (1 + 0.06 * noise(a * 2, v * 8)), y: H * (1 - 2 * v), c: mix(mix(c, light, 0.5 + 0.5 * cos(a * 7 + sin(v * 9))), tip, bell(1 - v, 0.16) * 0.8) }; }, nu, nv + 4), stem(0.014, 0.005, 0.004, H * 0.97, 0, '#7c9a4b', '#4d7a30')], R);
  },
  eggplant: (c, [w, h], nu, nv) => {
    const R = h / 2; const H = w * 0.43; const light = C('#5a2070');
    return lying([body((a, v) => { const wide = 0.55 + 0.45 * min(1, v / 0.7); const e = v > 0.72 ? sqrt(max(0, 1 - ((v - 0.72) / 0.28) ** 2)) : sqrt(min(1, v / 0.07)); return { r: R * wide * e, y: H * (1 - 2 * v), c: mix(c, light, noise(a * 2, v * 6) * 0.6) }; }, nu, nv + 2),
      paint(new THREE.ConeGeometry(R * 0.72, 0.034, 7, 1, false).translate(0, H * 0.94, 0), '#6f9a4a', '#4a7730'), stem(0.03, 0.008, 0.006, H, 0.12, '#6e9448', '#4f7d33')], R);
  },
  pear: (c, [w, h], nu, nv) => {
    const R = w / 2; const blush = C('#d99a3a'); const H = h * 0.9;
    return [body((a, v) => {
      const t = v * PI; const up = max(0, cos(t));
      const r = R * sin(t) * (1 - 0.52 * up ** 0.8);
      const speck = hash(Math.round(a * 9), Math.round(v * 40)) > 0.86 ? 0.35 : 0;
      return { r, y: H / 2 + (H / 2) * cos(t) - 0.04 * H * bell(r, R * 0.2) * (v < 0.5 ? 1 : -1), c: mix(mix(c, blush, bell(a - PI, 0.9) * 0.5 * (1 - v * 0.4)), C('#7d6a2a'), speck) };
    }, nu, nv), stem(0.026, 0.002, 0.003, H * 0.94, 0.35, '#5b4022', '#4a3319')];
  },
  potato: (c, [w, h, d], nu, nv) => {
    const dark = C('#8a6538'); const light = c.clone().lerp(C('#e6cd97'), 0.45);
    const g = body((a, v) => {
      const t = v * PI; const lump = 1 + 0.16 * (noise(cos(a) * 1.6 + 5, v * 3 + sin(a) * 1.6) - 0.5);
      const eye = [[1, 0.35], [2.6, 0.55], [4.4, 0.4], [5.6, 0.62]].reduce((s, [ea, ev]) => s + bell(Math.hypot((a - ea) * 0.6, (v - ev) * 2.2), 0.13), 0);
      return { r: 0.5 * sin(t) * lump * (1 - 0.05 * eye), y: 0.5 * cos(t), c: mix(mix(c, light, noise(a * 3, v * 7)), dark, eye * 0.75 + (noise(a * 9, v * 24) > 0.8 ? 0.22 : 0)) };
    }, nu, nv);
    g.rotateZ(PI / 2).scale(w, h, d).translate(0, h / 2, 0); g.computeVertexNormals();
    return [g];
  },
  onion: (c, [w, h], nu, nv) => {
    const R = w / 2; const H = h * 0.8; const dark = C('#9c5512'); const dry = C('#d9b98a');
    return [body((a, v) => {
      const t = v * PI; const r = R * sin(t) ** 0.9; const neck = bell(v, 0.12);
      return { r: r + R * 0.1 * neck * min(1, v * 14), y: H / 2 + (H / 2) * cos(t) + h * 0.2 * exp(-r / (R * 0.16)) * (v < 0.5 ? 1 : 0), c: mix(mix(c, dark, 0.65 * (0.5 + 0.5 * cos(a * 11 + noise(a, v * 3) * 2)) ** 2), dry, neck * 0.9 + bell(1 - v, 0.08)) };
    }, max(nu, 22), nv + 3)];
  },
  cabbage: (c, [w, h], nu, nv, fine) => {
    const R = w / 2; const vein = C('#e9f2c9'); const outer = C('#5f9a44');
    const head = body((a, v) => {
      const t = v * PI; const rib = abs(sin(a * 2.5 + v * 1.4)); const side = abs(sin((a * 2.5 + v * 1.4) * 4 + v * 9));
      return { r: R * 0.93 * sin(t) * (1 + 0.035 * noise(a * 3, v * 6)), y: h * 0.48 + h * 0.46 * cos(t), c: mix(mix(c, outer, v * 0.55 + noise(a * 2, v * 4) * 0.25), vein, bell(rib, 0.1) * 0.9 + bell(side, 0.16) * 0.28) };
    }, nu + 10, nv + 4);
    // Наружные листья: куски чуть большей сферы с волнистым краем.
    const leaves = Array.from({ length: fine ? 5 : 3 }, (_, i) => {
      const P: number[] = []; const K: number[] = []; const I: number[] = [];
      const mid = (i / (fine ? 5 : 3)) * 2 * PI; const n = fine ? 9 : 6; const m = fine ? 7 : 4;
      for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) {
        const u = (k / n) * 2 - 1; const s = j / m;
        const t = PI * (0.97 - 0.62 * s * (1 - 0.3 * u * u)); const a = mid + u * 0.85 * sin(PI * (0.22 + 0.6 * s));
        const r = R * (0.955 + 0.06 * s * s + 0.02 * sin(u * 9 + i) * s);
        P.push(cos(a) * r * sin(t), h * 0.48 + h * 0.49 * cos(t) * (r / R), sin(a) * r * sin(t));
        const col = mix(mix(outer, c, s * 0.5 + noise(u * 3 + i, s * 4) * 0.25), vein, bell(u, 0.07) * 0.9 + bell(abs(sin(u * 7 - s * 5)), 0.14) * 0.35); K.push(col.r, col.g, col.b);
      }
      for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const q = j * (n + 1) + k; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
      return finish(P, K, I);
    });
    return [head, ...leaves];
  },
  grape: (c, [w, h, d], _nu, _nv, fine) => {
    const light = C('#6d4a86'); const R = 0.0215; const out: THREE.BufferGeometry[] = [];
    const rows = fine ? [[6, 3], [5, 3], [4, 2], [3, 1]] : [[4, 2], [4, 2], [2, 1]];
    rows.forEach(([nx, nz], layer) => { for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const s = layer * 31 + i * 7 + k; const r = (fine ? R : R * 1.25) * (0.92 + hash(s, 3) * 0.16);
      const b = fine ? new THREE.SphereGeometry(r, 10, 7) : new THREE.IcosahedronGeometry(r, 1);
      const n = b.attributes.normal; const q = b.attributes.position; for (let z = 0; z < q.count; z++) n.setXYZ(z, q.getX(z) / r, q.getY(z) / r, q.getZ(z) / r);
      const x = (i + 0.5 - nx / 2) * (w / (rows[0][0] + 0.4)) + (hash(s, 1) - 0.5) * 0.008; const z = (k + 0.5 - nz / 2) * (d / (rows[0][1] + 0.5)) * (1 - 0.35 * max(0, x / w + 0.5)) + (hash(s, 2) - 0.5) * 0.008;
      const g = paint(b, `#${mix(c, light, 0.35 + hash(s, 5) * 0.5).getHexString()}`, `#${c.getHexString()}`);
      out.push(g.translate(x, R + layer * h * 0.235, z));
    } });
    out.push(paint(new THREE.CylinderGeometry(0.0025, 0.0035, 0.06, 5).rotateZ(0.9).translate(-w * 0.36, h * 0.86, 0), '#7a8a3c', '#5b6b2a'));
    return out;
  },
  banana: (c, _size, _nu, _nv, fine) => {
    const tip = C('#4a3518'); const green = C('#b3b83a');
    return [-2, -1, 0, 1, 2].map((i) => {
      const R = 0.115; const tn = fine ? 18 : 10; const rn = fine ? 9 : 6; const P: number[] = []; const K: number[] = []; const I: number[] = [];
      for (let j = 0; j <= tn; j++) for (let k = 0; k < rn; k++) {
        const s = j / tn; const a = s * 2; const b = (k / rn) * 2 * PI;
        const thin = 0.023 * max(0.17, sin(PI * min(1, 0.02 + s * 0.96)) ** 0.5); const edge = 1 + 0.07 * cos(b * 5);
        P.push((R + cos(b) * thin * edge) * cos(a), (R + cos(b) * thin * edge) * sin(a), sin(b) * thin * edge + i * 0.036 * min(1, 0.25 + s * 1.5));
        const spot = noise(s * 30 + i * 9, b * 3) > 0.84 ? 0.35 : 0; const col = mix(mix(mix(c, green, bell(s, 0.16) * 0.8), C('#8a6420'), spot + bell(cos(b * 2.5), 0.12) * 0.12), tip, bell(1 - s, 0.045) + bell(s, 0.03)); K.push(col.r, col.g, col.b);
      }
      for (let j = 0; j < tn; j++) for (let k = 0; k < rn; k++) { const q = j * rn + k; const e = j * rn + ((k + 1) % rn); I.push(q, e, q + rn, q + rn, e, e + rn); }
      const g = finish(P, K, I).rotateZ(PI * 1.5 - 1).translate(0, R + 0.012 + abs(i) * 0.004, 0);
      return g;
    });
  },
};

export function produceGeo(shape: string, color: string, fine: boolean): THREE.BufferGeometry {
  const parts = SHAPES[shape](C(color), PRODUCE_SIZE[shape], fine ? 30 : 16, fine ? 20 : 11, fine);
  return mergeGeometries(parts.map((g) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); return x; }))!;
}
