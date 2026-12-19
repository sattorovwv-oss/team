import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fileUrl } from '../api/client';
import type { Product } from '../api/types';
import { glyphs } from '../i18n';
import { drawPack, type Fill, ownGoods, tajikProduct } from './goods';
import { PRODUCE, PRODUCE_ROUGH, PRODUCE_SIZE, produceGeo } from './produce';

// Картинок товаров в API пока нет, поэтому упаковка рисуется сама: форма — по разделу,
// цвет — по разделу, надпись — из названия. Появится images[0] — она ляжет на этикетку.
type Kind = 'produce' | 'carton' | 'bottle' | 'can' | 'jar' | 'cup' | 'bag' | 'box' | 'loaf' | 'cake' | 'tray' | 'eggs' | 'cheese' | 'tube' | 'sack' | 'pen';

const BY_CATEGORY: Record<string, Kind> = {
  mevalar: 'produce', sabzavotlar: 'produce', 'meva-sabzavot': 'produce', 'non-pishiriqlar': 'loaf', 'sut-kefir': 'carton', pishloq: 'cheese',
  tuxum: 'eggs', 'gosht-kolbasa': 'tray', muzlatilgan: 'bag', 'guruch-makaron': 'bag', yog: 'bottle', 'tayyor-taomlar': 'tray', bakaleya: 'jar',
  'choy-qahva': 'box', shirinliklar: 'box', gazaklar: 'bag', gazlangan: 'bottle', energetiklar: 'can', sharbatlar: 'carton', gigiyena: 'jar',
  'maishiy-kimyo': 'sack', bolalar: 'jar', 'uy-hayvonlari': 'sack', kanselyariya: 'box',
};
const BY_WORD: [RegExp, Kind][] = [
  [/tort/, 'cake'], [/smetana|plombir/, 'cup'], [/pasta(si)?$/, 'tube'], [/shampun|sous/, 'bottle'], [/sovuq-choy/, 'bottle'], [/taglik/, 'sack'],
  [/ruchka/, 'pen'], [/sharbat/, 'carton'], [/findiqli/, 'jar'], [/holva/, 'tray'],
];
export function kindOf(p: Product): Kind {
  const cat = p.category?.slug ?? '';
  if (/findiqli/.test(p.slug)) return 'jar';
  if (BY_CATEGORY[cat] !== 'produce') for (const [re, k] of BY_WORD) if (re.test(p.slug)) return k;
  return BY_CATEGORY[cat] ?? 'box';
}
const COLD = new Set(['sut-kefir', 'sut-mahsulotlari', 'pishloq', 'tuxum', 'gosht-kolbasa', 'muzlatilgan']);
export const isCold = (p: Product) => COLD.has(p.category?.slug ?? '');
/** Напитки стоят в холодильниках со стеклянными дверцами: вода и газировка, соки, энергетики и холодный чай. */
const CHILLED = new Set(['gazlangan', 'sharbatlar', 'energetiklar']);
export const isChilled = (p: Product) => CHILLED.has(p.category?.slug ?? '');
export const isProduce = (p: Product) => kindOf(p) === 'produce';

/** Узнаваемый цвет упаковки там, где цвет раздела сбивал бы с толку. */
const PACK_COLOR: [RegExp, string][] = [
  [/coca-cola/, "#4a1a12"], [/red-bull/, "#24408e"], [/mineral/, "#5aa9d6"], [/olma-sharbati/, "#8fb83a"], [/anor/, "#a3243b"], [/choy-limon/, "#c98a1e"],
  [/zaytun/, "#6d7a2b"], [/kungaboqar/, "#e0a81c"], [/soya/, "#3a221a"], [/zira/, "#2f6b45"], [/qora-choy/, "#8c2f25"], [/shokolad/, "#6b3a24"], [/taglik/, "#4fb0a5"],
];

/** Что нарисовано на упаковке. Хлеб без рисунка. */
const FILLS: [RegExp, Fill][] = [
  [/red-bull|coca-cola|non-pishiriqlar|kanselyariya/, undefined as unknown as Fill], [/soya/, 'mung'], [/zaytun/, 'leaf'], [/yog$/, 'flower'], [/anor/, 'fruit'], [/olma|sharbat|salati|choy-limon/, 'fruit'], [/oshi|guruch/, 'rice'],
  [/findiqli|shokolad/, 'hazel'], [/popkorn|ozuqa/, 'chickpea'], [/kraker|chips|chuchvara|manti/, 'pasta'], [/gosht|kolbasa|sosiska|filesi/, 'meat'], [/pishloq|sut|plombir|tuxum/, 'milk'], [/qahva/, 'hazel'], [/gigiyena|kimyo|taglik/, 'drop'], [/./, 'flower'],
];

/** Размеры одной единицы на полке, метры. */
const SIZE: Record<Kind, [number, number, number]> = {
  produce: [0.1, 0.1, 0.1], carton: [0.12, 0.3, 0.12], bottle: [0.12, 0.36, 0.12], can: [0.09, 0.22, 0.09], jar: [0.13, 0.2, 0.13], cup: [0.14, 0.14, 0.14],
  bag: [0.24, 0.32, 0.1], box: [0.22, 0.24, 0.1], loaf: [0.26, 0.17, 0.17], cake: [0.34, 0.16, 0.34], tray: [0.28, 0.1, 0.22], eggs: [0.3, 0.11, 0.2],
  cheese: [0.24, 0.14, 0.16], tube: [0.24, 0.08, 0.07], sack: [0.3, 0.38, 0.14], pen: [0.1, 0.22, 0.1],
};
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const rand = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function tint(hex: string, dl: number, dh = 0) {
  const c = new THREE.Color(hex);
  const o = { h: 0, s: 0, l: 0 };
  c.getHSL(o, THREE.SRGBColorSpace);
  return `#${c.setHSL((o.h + dh + 1) % 1, o.s, Math.min(0.92, Math.max(0.08, o.l + dl)), THREE.SRGBColorSpace).getHexString()}`;
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number, lines: number) {
  const out: string[] = [];
  for (const w of text.split(/\s+/)) {
    const last = out[out.length - 1];
    if (last !== undefined && g.measureText(`${last} ${w}`).width <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out.slice(0, lines);
}

function drawLabel(g: CanvasRenderingContext2D, p: Product, x: number, y: number, w: number, h: number, base: string, tw = 0.9) {
  const seed = hash(p.slug);
  const accent = tint(base, 0.17, ((seed % 7) - 3) * 0.008);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = base; g.fillRect(x, y, w, h);
  g.fillStyle = accent;
  g.beginPath();
  if (seed % 3 === 0) g.arc(x + w / 2, y + h * 0.98, w * 0.52, 0, 7);
  else if (seed % 3 === 1) { g.moveTo(x, y + h * 0.66); g.lineTo(x + w, y + h * 0.52); g.lineTo(x + w, y + h); g.lineTo(x, y + h); }
  else g.ellipse(x + w / 2, y + h * 0.86, w * 0.62, h * 0.24, 0, 0, 7);
  g.fill();
  const full = glyphs(p.name.ru ?? p.name.uz);
  const title = full.replace(/(, | «).*$/, '').trim() || full;
  g.textAlign = 'center';
  g.fillStyle = '#fffdf8';
  const bh = h * 0.4;
  g.fillRect(x, y + h * 0.16, w, bh);
  let top = y + h * 0.16;
  const brandOnly = p.brand?.name.toLowerCase() === title.toLowerCase();
  if (brandOnly) {
    g.fillStyle = '#d8232a';
    g.fillRect(x, top, w, bh);
    g.fillStyle = '#fff';
    g.font = `italic 800 ${Math.round(Math.min(bh * 0.42, w * tw * 0.2))}px "Rubik Variable", sans-serif`;
    g.fillText(title, x + w / 2, top + bh * 0.62, w * tw);
  } else if (p.brand) {
    g.fillStyle = '#d8232a';
    g.fillRect(x, top, w, bh * 0.36);
    g.fillStyle = '#fff';
    g.font = `italic 800 ${Math.round(bh * 0.25)}px "Rubik Variable", sans-serif`;
    g.fillText(p.brand.name, x + w / 2, top + bh * 0.27, w * tw);
    top += bh * 0.36;
  }
  const room = y + h * 0.16 + bh - top;
  let size = Math.round(Math.min(room * 0.42, w * tw * 0.178));
  g.font = `700 ${size}px "Rubik Variable", sans-serif`;
  let lines = wrap(g, title, w * tw, 3);
  if (lines.length > 2 || lines.length * size * 1.1 > room) { size = Math.round(Math.min(size, room / 3.4)); g.font = `700 ${size}px "Rubik Variable", sans-serif`; lines = wrap(g, title, w * tw, 3); }
  g.fillStyle = '#2b2829';
  if (!brandOnly) lines.forEach((l, i) => g.fillText(l, x + w / 2, top + room / 2 + (i - (lines.length - 1) / 2) * size * 1.1 + size * 0.35, w * tw));
  if (p.size) {
    g.font = `700 ${Math.round(h * 0.07)}px "Rubik Variable", sans-serif`;
    g.fillStyle = '#fff';
    g.fillText(p.size, x + w / 2, y + h * 0.93, w * 0.9);
  }
  g.restore();
}

/** Красит грани: «перед» и «зад» берут этикетку, остальное — точку базового цвета слева. */
function frontUV(geo: THREE.BufferGeometry) {
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    if (Math.abs(n.getZ(i)) > 0.55) uv.setX(i, 0.0625 + uv.getX(i) * 0.9375);
    else uv.setXY(i, 0.02, 0.5);
  }
  return geo;
}
function lathe(points: [number, number][], h: number, fine: boolean) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), fine ? 20 : 12);
  const pos = g.attributes.position;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setY(i, pos.getY(i) / h);
  return g;
}
function pillow(w: number, h: number, d: number, fine: boolean) {
  const g = new THREE.BoxGeometry(w, h, d, fine ? 8 : 4, fine ? 10 : 6, 1).translate(0, h / 2, 0);
  frontUV(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(p.getX(i)) / (w / 2);
    const v = Math.abs(p.getY(i) / h - 0.5) * 2;
    p.setZ(i, p.getZ(i) * Math.max(0.04, Math.sqrt(Math.max(0, 1 - v ** 4)) * (1 - 0.6 * u ** 4)));
  }
  g.computeVertexNormals();
  return g;
}
function plain(geo: THREE.BufferGeometry) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  return g;
}

function packGeo(kind: Kind, fine: boolean): THREE.BufferGeometry {
  const [w, h, d] = SIZE[kind];
  const r = w / 2;
  const box = (bw: number, bh: number, bd: number) => frontUV(new THREE.BoxGeometry(bw, bh, bd).translate(0, bh / 2, 0));
  switch (kind) {
    case 'bottle': return lathe([[0, 0], [r * 0.94, 0.004], [r, 0.02], [r, h * 0.56], [r * 0.86, h * 0.68], [r * 0.36, h * 0.84], [r * 0.34, h * 0.9], [r * 0.4, h * 0.9], [r * 0.4, h], [0, h]], h, fine);
    case 'can': return lathe([[0, 0], [r * 0.84, 0], [r, 0.014], [r, h - 0.02], [r * 0.84, h], [0, h - 0.004]], h, fine);
    case 'jar': return lathe([[0, 0], [r, 0.005], [r, h * 0.74], [r * 0.82, h * 0.8], [r * 0.88, h * 0.8], [r * 0.88, h], [0, h]], h, fine);
    case 'cup': return lathe([[0, 0], [r * 0.74, 0], [r * 0.98, h * 0.92], [r, h * 0.92], [r, h], [0, h]], h, fine);
    case 'cake': return lathe([[0, 0], [r, 0], [r, h * 0.94], [r * 0.95, h], [0, h]], h, fine);
    case 'bag': case 'sack': return pillow(w, h, d, fine);
    case 'carton': {
      const body = box(w, h * 0.82, d);
      const roof = new THREE.CylinderGeometry(d * 0.06, d * 0.705, h * 0.18, 4, 1).rotateY(Math.PI / 4).translate(0, h * 0.91, 0);
      const uv = roof.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.02, 0.5);
      return mergeGeometries([plain(body), plain(roof)])!;
    }
    case 'loaf': {
      const g = new THREE.CapsuleGeometry(d / 2, w - d, fine ? 6 : 3, fine ? 14 : 9).rotateZ(Math.PI / 2).scale(1, h / d, 1).translate(0, h / 2, 0);
      return frontUV(g);
    }
    case 'tray': case 'eggs': {
      // Лоток стоит под наклоном, этикетка сверху видна покупателю.
      const g = new THREE.BoxGeometry(w, d, h * 0.6).translate(0, d / 2, 0);
      return frontUV(g).rotateX(-0.55).translate(0, 0.02, 0);
    }
    default: return box(w, h, d);
  }
}

/** geometry — подробная, для миниатюр и товара в тележке; shelf — лёгкая, для сотен штук на полках. */
export interface Visual { geometry: THREE.BufferGeometry; shelf: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; size: [number, number, number]; kind: Kind | 'own'; stack: number; tinted: boolean }
const cache = new Map<string, Visual>();

// Форма одна на все товары вида: пара десятков геометрий вместо отдельной у каждого товара.
const shapes = new Map<string, THREE.BufferGeometry>();
function shapeOf(name: string, make: (fine: boolean) => THREE.BufferGeometry) {
  const get = (fine: boolean) => {
    const key = `${name}|${fine}`;
    if (!shapes.has(key)) shapes.set(key, make(fine));
    return shapes.get(key)!;
  };
  return { geometry: get(true), shelf: get(false) };
}

export function visualOf(p: Product): Visual {
  const image = p.images[0] ?? '';
  const key = `${p.id}|${p.slug}|${p.name.uz}|${p.size}|${p.category?.id}|${image}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const kind = kindOf(p);
  let v: Visual;
  const own = ownGoods(p);
  if (own) v = { ...own, kind: 'own', tinted: false };
  else if (kind === 'produce') {
    const found = PRODUCE.find(([re]) => re.test(p.slug));
    const shape = found?.[2] ?? 'ball';
    const color = found?.[1] ?? p.category?.color ?? '#7cb342';
    v = { ...shapeOf(`${shape}|${color}`, (fine) => produceGeo(shape, color, fine)), material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: PRODUCE_ROUGH[shape] ?? 0.62, side: shape === 'cabbage' || shape === 'herb' ? THREE.DoubleSide : THREE.FrontSide }), size: PRODUCE_SIZE[shape], kind, stack: 0, tinted: true };
  } else {
    const seed = hash(p.slug);
    const known = PACK_COLOR.find(([re]) => re.test(p.slug))?.[1];
    const tone = kind === 'loaf' ? '#c98743' : p.category?.color ?? p.section?.color ?? '#d8232a';
    const base = known ?? tint(tone, ((seed % 5) - 3) * 0.03, ((seed % 9) - 4) * 0.006);
    const round = ['bottle', 'can', 'jar', 'cup', 'cake'].includes(kind);
    const cv = document.createElement('canvas');
    cv.width = round ? 512 : 272;
    cv.height = 320;
    const g = cv.getContext('2d')!;
    const texture = new THREE.CanvasTexture(cv);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const [w, h, d] = SIZE[kind];
    const draw = (img?: HTMLImageElement) => {
      g.fillStyle = kind === 'bottle' ? tint(base, -0.1) : base;
      g.fillRect(0, 0, cv.width, cv.height);
      const paint = (x: number, y: number, pw: number, ph: number) => {
        const art = FILLS.find(([re]) => re.test(`${p.slug} ${p.category?.slug ?? ''}`))?.[1];
        if (!img && art && p.brand?.name.toLowerCase() !== glyphs(p.name.uz).toLowerCase()) return drawPack(g, x, y, pw, ph, { title: tajikProduct(p), sub: p.name.ru ?? p.name.uz, size: p.size, base, fill: art, brand: p.brand?.name });
        if (!img) return drawLabel(g, p, x, y, pw, ph, base, round ? 0.62 : 0.9);
        g.fillStyle = '#fff'; g.fillRect(x, y, pw, ph);
        const k = Math.min(pw / img.width, ph / img.height);
        g.drawImage(img, x + (pw - img.width * k) / 2, y + (ph - img.height * k) / 2, img.width * k, img.height * k);
      };
      if (round) {
        const [top, bottom] = kind === 'bottle' ? [0.42, 0.94] : kind === 'can' ? [0.06, 0.97] : kind === 'jar' ? [0.26, 0.96] : kind === 'cup' ? [0.1, 0.96] : [0.12, 0.98];
        if (kind === 'bottle') { g.fillStyle = '#d8232a'; g.fillRect(0, 0, 512, 32); }
        if (kind === 'jar') { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, 512, 64); }
        for (const x of [0, 256]) paint(x, top * 320, 256, (bottom - top) * 320);
      } else {
        paint(16, 0, 256, 320);
      }
      texture.needsUpdate = true;
    };
    draw();
    if (image) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { draw(img); thumbs.delete(key); };
      img.src = fileUrl(image);
    }
    v = { ...shapeOf(kind, (fine) => packGeo(kind, fine)), material: new THREE.MeshStandardMaterial({ map: texture, roughness: kind === 'can' || kind === 'bottle' ? 0.35 : 0.7 }), size: [w, kind === 'tray' || kind === 'eggs' ? d * 0.95 : h, d], kind, stack: 0, tinted: false };
  }
  cache.set(key, v);
  return v;
}

// Миниатюры для списков: та же упаковка, один раз отрисованная в картинку.
const thumbs = new Map<string, string>();
let stage: { r: THREE.WebGLRenderer; s: THREE.Scene; c: THREE.PerspectiveCamera } | null | undefined;

export function thumbOf(p: Product): string {
  const key = `${p.id}|${p.slug}|${p.name.uz}|${p.size}|${p.category?.id}|${p.images[0] ?? ''}`;
  const hit = thumbs.get(key);
  if (hit) return hit;
  if (stage === undefined) {
    try {
      const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.setSize(220, 220, false);
      const s = new THREE.Scene();
      s.add(new THREE.HemisphereLight('#ffffff', '#cbbfae', 2.6));
      const l = new THREE.DirectionalLight('#fff', 2.2);
      l.position.set(1, 2, 3);
      s.add(l);
      stage = { r, s, c: new THREE.PerspectiveCamera(24, 1, 0.01, 10) };
    } catch { stage = null; }
  }
  if (!stage) return '';
  const { r, s, c } = stage;
  const v = visualOf(p);
  const m = new THREE.Mesh(v.geometry, v.material);
  m.rotation.y = v.kind === 'produce' ? 0.2 : ['bottle', 'can', 'jar', 'cup', 'cake'].includes(v.kind) ? -Math.PI / 2 : -0.3;
  s.add(m);
  const box = new THREE.Box3().setFromObject(m);
  const mid = box.getCenter(new THREE.Vector3());
  const rad = box.getSize(new THREE.Vector3()).length() / 2;
  c.position.set(mid.x, mid.y + rad * 1.1, mid.z + rad * 4.6);
  c.lookAt(mid);
  r.render(s, c);
  s.remove(m);
  const url = r.domElement.toDataURL('image/png');
  thumbs.set(key, url);
  return url;
}
