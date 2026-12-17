import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Product } from '../api/types';

// Таджикские товары: кулча, сухофрукты, чайники, пиёлы, тоқӣ. Форма и рисунок — по слову в slug.
type G = CanvasRenderingContext2D;
type Size = [number, number, number];
export interface Own { geometry: THREE.BufferGeometry; shelf: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; size: Size; stack: number }
const { sin, cos, PI, sqrt, abs, floor } = Math;
const rnd = (n: number) => { const x = sin(n * 91.7 + 47.3) * 43758.5453; return x - floor(x); };
const FONT = '"Rubik Variable", sans-serif';

/** Названия товаров по-таджикски: на сервере их нет. Нет в списке — покажем русское. */
const TJ: Record<string, string> = {
  'banan-ekvador': 'Банан', 'olma-semerenko': 'Себи сабз', 'nok-xitoy': 'Нок', 'kivi-xitoy': 'Киви', 'qora-uzum': 'Ангури сиёҳ', 'pushti-pomidor': 'Помидор', 'yuvilgan-kartoshka': 'Картошка',
  'sariq-piyoz': 'Пиёз', 'oqbosh-karam': 'Карам', 'tost-noni': 'Нони тост', 'borodinskiy-non': 'Нони сиёҳ', 'gamburger-bulochka': 'Нони гамбургер', 'napoleon-tort': 'Торти Наполеон', 'sut-3-2': 'Шир 3,2%', 'sut-2-5': 'Шир 2,5%',
  'kefir-2-5': 'Кефир', 'bodomli-ichimlik': 'Шири бодом', 'smetana-15': 'Қаймоқ', 'gouda-48': 'Панири Гауда', 'maasdam-45': 'Панири Маасдам', 'motsarella-45': 'Моцарелла', 'tuxum-jigarrang-10': 'Тухми мурғ', 'bedana-tuxumi': 'Тухми бедона',
  'tovuq-filesi': 'Гӯшти мурғ', 'mol-goshti-qiyma': 'Қимаи гов', 'doktor-kolbasa': 'Ҳасиби Докторӣ', 'sutli-sosiska': 'Сосиска', 'gosht-manti': 'Манту', chuchvara: 'Тушбера', 'vanilli-plombir': 'Яхмос', 'olivye-salati': 'Хӯриши Оливье', 'sezar-salati': 'Хӯриши Сезар',
  'toy-oshi': 'Оши палов', 'lazer-guruch': 'Биринҷи Лазер', basmati: 'Биринҷи Басматӣ', 'penne-rigate': 'Макарон', 'kungaboqar-yogi': 'Равғани офтобпараст', 'zaytun-yogi': 'Равғани зайтун', 'soya-sousi': 'Қайлаи соя', 'qora-choy-ahmad': 'Чойи сиёҳ', 'kok-choy-zira': 'Чойи кабуд',
  'qahva-3in1': 'Қаҳва 3 дар 1', 'sutli-shokolad': 'Шоколади ширӣ', 'findiqli-pasta': 'Хамираи фундуқ', 'yongoqli-holva': 'Ҳалвои чормағзӣ', 'mineral-suv-gaz': 'Оби минералӣ', 'olma-sharbati': 'Шарбати себ', 'anor-sharbati': 'Шарбати анор', 'tish-pastasi': 'Хамираи дандон',
  shampun: 'Шампун', 'kir-yuvish-kukuni': 'Хокаи ҷомашӯӣ', 'sovuq-choy-limon': 'Чойи хунук', 'kartoshka-chipslari': 'Чипс', 'qovurilgan-pista': 'Писта', 'tuzli-kraker': 'Крекер', popkorn: 'Попкорн', 'olmali-pyure': 'Пюреи себ', 'bolalar-taglik': 'Уребча', 'bolalar-sharbati': 'Шарбати кӯдакона',
  'mushuk-ozuqasi': 'Хӯроки гурба', 'it-ozuqasi': 'Хӯроки саг', 'daftar-48': 'Дафтар', 'kok-ruchka': 'Ручка', 'rangli-qalamlar': 'Қаламҳои ранга',
  qovun: 'Харбуза', tarvuz: 'Тарбуз', anor: 'Анор', bodring: 'Бодиринг', limon: 'Лимӯ', mandarin: 'Мандарин', 'qizil-qalampir': 'Қаламфур', baqlajon: 'Боимҷон', sarimsoq: 'Сирпиёз', kashnich: 'Кашнич', shivit: 'Шибит', rayhon: 'Райҳон',
  mayiz: 'Мавиз', 'qora-olu': 'Олуи хушк', zardolu: 'Зардолу', 'bodom-magzi': 'Бодом', 'tuzli-pista': 'Писта', yongoq: 'Чормағз', findiq: 'Фундуқ', 'tandir-kulcha': 'Кулча', 'obi-non': 'Нон',
  'suv-zulol': 'Оби зулол', 'suv-kohsor': 'Оби кӯҳсор', 'kulcha-shirin': 'Кулчаи ширин', 'kulcha-yogli': 'Кулчаи равғанӣ', 'paket-zardolu': 'Зардолу', 'paket-mayiz': 'Мавиз', 'paket-bodom': 'Бодом', 'paket-yongoq': 'Чормағз', 'paket-noxat': 'Нахӯд', 'paket-mosh': 'Мош',
  'paket-devzira': 'Биринҷи девзира', 'paket-lagmon': 'Угро', 'lotok-pista': 'Писта', 'lotok-findiq': 'Фундуқ', 'lotok-holva': 'Ҳалво', 'savat-non': 'Нони танӯрӣ', 'savat-fatir': 'Фатир', 'savat-kulcha': 'Кулча', 'nabot-savat': 'Набот', 'sut-vatan': 'Шири ватанӣ', 'qatiq-vatan': 'Ҷурғот',
  'choy-kabud': 'Чойи кабуд №95', 'choy-siyoh': 'Чойи сиёҳ', 'choynak-kok': 'Чойник', 'choynak-loy': 'Чойники сафолӣ', 'kosa-atlas': 'Коса', 'kosa-sabz': 'Косаи сабз', 'piyola-kok': 'Пиёла', lagan: 'Лаъли', koza: 'Кӯза', 'toqi-chust': 'Тоқии чустӣ', 'toqi-gulduzi': 'Тоқии гулдӯзӣ', 'toqi-sabz': 'Тоқии сабз',
  'shampun-gul': 'Шампуни гул', 'shampun-alaf': 'Шампуни алафӣ', 'dush-geli': 'Гели душ', losyon: 'Лосион', 'suyuq-sovun': 'Собуни моеъ', balzam: 'Балзам', 'idish-suyuqligi': 'Барои зарф', 'oyna-suyuqligi': 'Барои шиша', oqartirgich: 'Сафедкунанда', 'kir-geli': 'Гели ҷомашӯӣ',
};
export const tajikProduct = (p: Product) => TJ[p.slug] ?? p.name.ru ?? p.name.uz;

const ruOf = (p: Product) => p.name.ru ?? p.name.uz;
const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); if (k > 0) c.lerp(new THREE.Color('#fff'), k); else c.multiplyScalar(1 + k); return `#${c.getHexString()}`; };
function canvas(w: number, h: number, draw: (g: G) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- рисунки ----------
export type Fill = 'apricot' | 'raisin' | 'almond' | 'walnut' | 'chickpea' | 'mung' | 'rice' | 'noodle' | 'pista' | 'hazel' | 'halva' | 'leaf' | 'milk' | 'drop' | 'flower' | 'pasta' | 'fruit' | 'meat';
const BITS: Partial<Record<Fill, [string[], number, number, string]>> = {
  apricot: [['#ee8a1c', '#f6a233', '#d97212'], 15, 0.78, '#8a4209'], raisin: [['#3b2230', '#2a1822', '#55303c'], 9, 0.7, '#120a0e'], almond: [['#a9642c', '#bd7a3e', '#8f5222'], 12, 0.5, '#4a260c'], walnut: [['#c59a63', '#b4864d', '#d6b07c'], 16, 0.92, '#62431f'],
  chickpea: [['#e6c382', '#d9b26c', '#f0d49b'], 8, 0.95, '#8e6a30'], mung: [['#6f8a2d', '#819c3a', '#5b7424'], 5, 0.8, '#33430f'], rice: [['#f3e6d0', '#e9cdb0', '#fff6e6'], 7, 0.3, '#b08f6c'], pista: [['#dcc39a', '#cfe08d', '#e8d5b2'], 11, 0.66, '#7a6237'],
  hazel: [['#b5713a', '#c98a50', '#95572a'], 11, 0.95, '#54300f'], pasta: [['#eec25c', '#f5d27c', '#dfae42'], 12, 0.4, '#9b7018'], fruit: [['#d8352c', '#f0a024', '#7fae3a'], 24, 0.95, '#5a1b10'], meat: [['#c9474a', '#dd7672', '#f2d9cf'], 22, 0.6, '#7d1d20'],
};
/** Сыпучее содержимое: каждая штучка с бликом и тенью. */
export function drawFill(g: G, x: number, y: number, w: number, h: number, kind: Fill, seed = 1, k = 1) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const b = BITS[kind];
  if (b) {
    const [col, r0, flat, dark] = b; const r = r0 * k;
    g.fillStyle = dark; g.fillRect(x, y, w, h);
    const step = r * 1.25;
    for (let yy = -1; yy * step < h + r; yy++) for (let xx = -1; xx * step < w + r; xx++) {
      const s = seed * 131 + yy * 57 + xx;
      const px = x + (xx + (yy % 2) / 2 + (rnd(s) - 0.5) * 0.7) * step; const py = y + (yy + (rnd(s + 1) - 0.5) * 0.7) * step;
      g.save(); g.translate(px, py); g.rotate(rnd(s + 2) * PI);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(r * 0.12, r * 0.16, r, r * flat, 0, 0, 7); g.fill();
      const q = g.createRadialGradient(-r * 0.35, -r * flat * 0.4, r * 0.05, 0, 0, r); const c = col[floor(rnd(s + 3) * col.length)];
      q.addColorStop(0, shade(c, 0.42)); q.addColorStop(0.45, c); q.addColorStop(1, shade(c, -0.45)); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, r, r * flat, 0, 0, 7); g.fill();
      if (kind === 'apricot' || kind === 'almond' || kind === 'walnut' || kind === 'raisin') { g.strokeStyle = 'rgba(50,20,0,.32)'; g.lineWidth = r * 0.09; for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(0, i * r * flat * 0.35, r * 0.7, r * 0.16, 0, 0, PI); g.stroke(); } }
      g.restore();
    }
  } else if (kind === 'noodle') {
    g.fillStyle = '#c99f52'; g.fillRect(x, y, w, h); g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { g.strokeStyle = ['#f5dfa5', '#ead08c', '#fbebc0'][i % 3]; g.lineWidth = 3 * k; const a = x + rnd(seed + i) * w; const c = y + rnd(seed + i + 200) * h; g.beginPath(); g.moveTo(a - 60, c); g.bezierCurveTo(a - 20, c - 34, a + 20, c + 34, a + 60, c + (rnd(i) - 0.5) * 30); g.stroke(); }
  } else if (kind === 'halva') {
    g.fillStyle = '#d9bd8c'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const cw = w / 4; const ch = h / 3; g.fillStyle = ['#ead2a2', '#e2c690', '#f0dcb3'][(i + j) % 3]; g.beginPath(); g.roundRect(x + i * cw + 3, y + j * ch + 3, cw - 6, ch - 6, 5); g.fill(); for (let n = 0; n < 5; n++) { g.fillStyle = '#9c6a38'; g.beginPath(); g.ellipse(x + (i + 0.15 + rnd(i * 9 + j * 5 + n) * 0.7) * cw, y + (j + 0.2 + rnd(i * 3 + j + n * 7) * 0.6) * ch, 5, 3, n, 0, 7); g.fill(); } }
  } else if (kind === 'leaf') {
    for (let i = 0; i < 12; i++) { const a = -PI / 2 + (i - 5.5) * 0.23; g.save(); g.translate(x + w / 2, y + h * 1.02); g.rotate(a + PI / 2); const L = h * (0.75 + rnd(i) * 0.25); const q = g.createLinearGradient(-L * 0.12, 0, L * 0.12, 0); q.addColorStop(0, '#2c6b2a'); q.addColorStop(0.5, '#7fb84d'); q.addColorStop(1, '#3d8434'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.17, -L * 0.5, 0, -L); g.quadraticCurveTo(-L * 0.17, -L * 0.5, 0, 0); g.fill(); g.strokeStyle = '#d7eaa8'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L * 0.95); g.stroke(); g.restore(); }
  } else if (kind === 'milk') {
    g.fillStyle = '#7db342'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.5); g.quadraticCurveTo(x + w * 0.3, y + h * 0.2, x + w * 0.6, y + h * 0.5); g.quadraticCurveTo(x + w * 0.8, y + h * 0.65, x + w, y + h * 0.4); g.lineTo(x + w, y + h); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.78); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(x + (i - 0.5) * w / 8, y + h * (0.6 + (i % 2) * 0.2), x + i * w / 8, y + h * 0.8); g.lineTo(x + w, y + h); g.fill();
  } else if (kind === 'drop') {
    for (let i = 0; i < 9; i++) { const a = x + rnd(seed + i) * w; const b = y + rnd(seed + i * 3) * h; const r = (6 + rnd(i) * 12) * k; const q = g.createRadialGradient(a - r * 0.3, b - r * 0.3, 1, a, b, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = q; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); }
  } else {
    for (let i = 0; i < 3; i++) { const a = x + w * (0.24 + i * 0.26); const b = y + h * (0.6 - (i % 2) * 0.16); const r = h * 0.3; for (let p = 0; p < 8; p++) { g.save(); g.translate(a, b); g.rotate(p * PI / 4); g.fillStyle = ['#fff', '#ffd7e4', '#fff3c4'][i]; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.24, r * 0.46, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#f2b22c'; g.beginPath(); g.arc(a, b, r * 0.22, 0, 7); g.fill(); }
  }
  g.restore();
}
/** Румяная лепёшка с наколотым узором. */
function drawBread(g: G, cx: number, cy: number, R: number, seed: number) {
  const q = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  [[0, '#d29a52'], [0.42, '#cf9248'], [0.5, '#e0ab62'], [0.72, '#c67c30'], [0.88, '#a95c1e'], [1, '#c98a45']].forEach(([t, c]) => q.addColorStop(t as number, c as string));
  g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 150; i++) { const a = rnd(seed + i) * 7; const r = sqrt(rnd(seed + i + 400)) * R; g.fillStyle = rnd(i + seed) > 0.5 ? 'rgba(255,226,160,.13)' : 'rgba(110,45,5,.12)'; g.beginPath(); g.ellipse(cx + cos(a) * r, cy + sin(a) * r, R * (0.04 + rnd(i) * 0.1), R * (0.03 + rnd(i + 5) * 0.06), a, 0, 7); g.fill(); }
  for (const [rr, n] of [[0.08, 1], [0.2, 8], [0.32, 14], [0.42, 22]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; const x = cx + cos(a) * rr * R; const y = cy + sin(a) * rr * R; g.fillStyle = '#7a4413'; g.beginPath(); g.arc(x, y, R * 0.021, 0, 7); g.fill(); g.fillStyle = 'rgba(255,228,170,.55)'; g.beginPath(); g.arc(x + R * 0.012, y + R * 0.016, R * 0.011, 0, 7); g.fill(); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; g.strokeStyle = 'rgba(112,52,12,.4)'; g.lineWidth = R * 0.022; g.beginPath(); g.moveTo(cx + cos(a) * R * 0.56, cy + sin(a) * R * 0.56); g.quadraticCurveTo(cx + cos(a + 0.1) * R * 0.72, cy + sin(a + 0.1) * R * 0.72, cx + cos(a) * R * 0.9, cy + sin(a) * R * 0.9); g.stroke(); }
  for (let i = 0; i < 110; i++) { const a = rnd(seed + i * 3) * 7; const r = (0.1 + rnd(seed + i * 7) * 0.75) * R; g.save(); g.translate(cx + cos(a) * r, cy + sin(a) * r); g.rotate(a * 5); g.fillStyle = i % 4 ? '#f8e7bd' : '#33221a'; g.beginPath(); g.ellipse(0, 0, R * 0.02, R * 0.011, 0, 0, 7); g.fill(); g.restore(); }
  g.restore();
}
function drawWeave(g: G, x: number, y: number, w: number, h: number, n: number, m: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#5a3717'; g.fillRect(x, y, w, h); const cw = w / n; const ch = h / m;
  for (let j = 0; j < m; j++) for (let i = -1; i < n; i++) { const px = x + (i + (j % 2) / 2) * cw; const py = y + j * ch; const q = g.createLinearGradient(0, py, 0, py + ch); q.addColorStop(0, '#9c6c37'); q.addColorStop(0.35, ['#ddb075', '#cf9d5f', '#d6a768'][(i + j * 2 + 9) % 3]); q.addColorStop(1, '#774b20'); g.fillStyle = q; g.beginPath(); g.roundRect(px + 1, py + 0.5, cw * 0.94, ch - 1, ch * 0.45); g.fill(); }
  g.restore();
}
/** Сине-белая роспись «пахта» или цветная: лепестки в медальонах. */
function drawPaxta(g: G, x: number, y: number, w: number, h: number, ink: string, paper: string, gold: string, n: number) {
  g.fillStyle = ink; g.fillRect(x, y, w, h);
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * cw; const cy = y + h * 0.5; const R = Math.min(cw * 0.46, h * 0.42);
    g.fillStyle = paper; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.strokeStyle = gold; g.lineWidth = R * 0.07; g.beginPath(); g.arc(cx, cy, R * 0.94, 0, 7); g.stroke();
    for (let p = 0; p < 5; p++) { g.save(); g.translate(cx, cy + R * 0.35); g.rotate((p - 2) * 0.55); g.fillStyle = ink; g.beginPath(); g.ellipse(0, -R * 0.55, R * 0.16, R * 0.42, 0, 0, 7); g.fill(); g.fillStyle = paper; g.beginPath(); g.ellipse(0, -R * 0.6, R * 0.06, R * 0.24, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = gold; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * cw * 0.5, y + h * 0.16, R * 0.1, 0, 7); g.fill(); g.beginPath(); g.arc(cx + s * cw * 0.5, y + h * 0.84, R * 0.1, 0, 7); g.fill(); }
  }
  g.fillStyle = gold; g.fillRect(x, y, w, h * 0.035); g.fillRect(x, y + h * 0.965, w, h * 0.035);
}
const fitText = (g: G, s: string, size: number, w: number, weight = 800) => { let z = size; do { g.font = `${weight} ${z}px ${FONT}`; z -= 1; } while (z > 8 && g.measureText(s).width > w); };
/** Кайма по краю упаковки. */
export function band(g: G, x: number, y: number, w: number, h: number, a = '#b3191d', b = '#f7e9c8', c = '#12803c') {
  g.fillStyle = a; g.fillRect(x, y, w, h); const n = Math.max(3, Math.round(w / h)); const s = w / n;
  for (let i = 0; i < n; i++) { const cx = x + (i + 0.5) * s; const cy = y + h / 2; for (const [k, col] of [[0.46, b], [0.3, c], [0.14, b]] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - h * k); g.lineTo(cx + s * k, cy); g.lineTo(cx, cy + h * k); g.lineTo(cx - s * k, cy); g.fill(); } }
}
export interface Pack { title: string; sub: string; size?: string | null; base: string; fill: Fill; brand?: string | null }
/** Лицо упаковки: цвет, кайма, рисунок содержимого, табличка с названием, блик плёнки. */
export function drawPack(g: G, x: number, y: number, w: number, h: number, o: Pack, gloss = 0.3) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, shade(o.base, 0.22)); q.addColorStop(0.5, o.base); q.addColorStop(1, shade(o.base, -0.28)); g.fillStyle = q; g.fillRect(x, y, w, h);
  drawFill(g, x, y + h * 0.56, w, h * 0.37, o.fill, o.title.length, w / 230);
  const bh = h * 0.07; band(g, x, y + h * 0.03, w, bh); band(g, x, y + h * 0.93, w, bh);
  g.textAlign = 'center';
  if (o.brand) { g.fillStyle = '#fff'; fitText(g, o.brand, h * 0.1, w * 0.84); g.fillText(o.brand, x + w / 2, y + h * 0.195); }
  const ty = y + h * (o.brand ? 0.225 : 0.15); const th = h * (o.brand ? 0.31 : 0.38);
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(x + w * 0.06, ty, w * 0.88, th, w * 0.05); g.fill(); g.strokeStyle = '#d7a638'; g.lineWidth = w * 0.012; g.stroke();
  const words = o.title.split(' '); const two = words.length > 1 && o.title.length > 10; const cut = Math.ceil(words.length / 2); const lines = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [o.title];
  g.fillStyle = '#9c1016'; lines.forEach((l, i) => { fitText(g, l, two ? th * 0.32 : th * 0.42, w * 0.8); g.fillText(l, x + w / 2, ty + th * (two ? 0.33 + i * 0.3 : 0.5)); });
  g.fillStyle = '#3a3431'; fitText(g, o.sub, th * 0.17, w * 0.8, 500); g.fillText(o.sub, x + w / 2, ty + th * 0.85);
  if (o.size) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(x + w * 0.62, y + h * 0.83, w * 0.34, h * 0.085, h * 0.04); g.fill(); g.fillStyle = '#fff'; fitText(g, o.size, h * 0.062, w * 0.3, 700); g.fillText(o.size, x + w * 0.79, y + h * 0.895); }
  const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, 'rgba(0,0,0,.28)'); s.addColorStop(0.1, 'rgba(0,0,0,0)'); s.addColorStop(0.2, `rgba(255,255,255,${gloss})`); s.addColorStop(0.3, 'rgba(255,255,255,0)'); s.addColorStop(0.88, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = s; g.fillRect(x, y, w, h);
  g.restore();
}

// ---------- формы ----------
type Geo = THREE.BufferGeometry;
const raw = (g: Geo) => (g.index ? g.toNonIndexed() : g);
const sew = (list: Geo[]) => mergeGeometries(list.map(raw))!;
/** Сдвигает развёртку в прямоугольник атласа. */
function uvTo(g: Geo, u0: number, v0: number, u1: number, v1: number) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0)); return g; }
const dot = (g: Geo, u: number, v: number) => uvTo(g, u, v, u, v);
function turned(pts: [number, number][], n: number, smooth = 0) {
  const v = pts.map(([r, y]) => new THREE.Vector2(r, y)); const line = smooth ? new THREE.SplineCurve(v).getPoints(smooth).map((p) => p.setX(Math.max(0, p.x))) : v;
  const g = new THREE.LatheGeometry(line, n); const p = g.attributes.position; const a = g.attributes.uv; const top = Math.max(...line.map((q) => q.y)); for (let i = 0; i < p.count; i++) a.setY(i, p.getY(i) / top); return g;
}
/** Лепёшка: сверху рисунок целиком, с боков — цвет корки. */
function bread(R: number, n: number) {
  const g = turned(([[0, 0.02], [0.4, 0.017], [0.5, 0.026], [0.68, 0.046], [0.86, 0.043], [0.98, 0.024], [0.94, 0.005], [0, 0]] as [number, number][]).map(([r, y]) => [r * R, y * (R / 0.13)]), n);
  const p = g.attributes.position; const a = g.attributes.uv; for (let i = 0; i < p.count; i++) a.setXY(i, 0.5 + p.getX(i) / R / 2.06, 0.5 - p.getZ(i) / R / 2.06); return g;
}
/** Плетёная корзинка с бортом. */
const basket = (w: number, h: number, d: number) => [
  ...[0, 1, 2, 3].map((i) => new THREE.PlaneGeometry(i % 2 ? d : w, h).rotateX(-0.12).translate(0, h / 2, (i % 2 ? w : d) / 2 - 0.004).rotateY((i * PI) / 2)),
  ...[0, 1, 2, 3].map((i) => new THREE.BoxGeometry((i % 2 ? d : w) + 0.016, 0.018, 0.016).translate(0, h, (i % 2 ? w : d) / 2 - 0.006).rotateY((i * PI) / 2)),
];
const frontOnly = (g: Geo, side: [number, number] = [0.01, 0.5]) => { const n = g.attributes.normal; const a = g.attributes.uv; for (let i = 0; i < n.count; i++) if (n.getZ(i) < 0.5) a.setXY(i, ...side); return g; };
function pillow(w: number, h: number, d: number, n: number) {
  const g = new THREE.BoxGeometry(w, h, d, n, n + 2, 1).translate(0, h / 2, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = abs(p.getX(i)) / (w / 2); const v = abs(p.getY(i) / h - 0.46) * 2; p.setZ(i, p.getZ(i) * Math.max(0.05, sqrt(Math.max(0, 1 - Math.min(1, v) ** 3.4)) * (1 - 0.62 * u ** 4)) + sin(p.getX(i) * 90) * 0.0015 * v); }
  g.computeVertexNormals(); return g;
}

interface Def { size: Size; stack?: number; rough?: number; metal?: number; clear?: boolean; double?: boolean; tex: [number, number, (g: G, p: Product) => void]; geo: (fine: boolean) => Geo }
const label = (p: Product, base: string, fill: Fill): Pack => ({ title: tajikProduct(p), sub: p.name.ru ?? p.name.uz, size: p.size, base, fill });

const bag = (fill: Fill, accent: string): Def => ({ size: [0.2, 0.27, 0.08], rough: 0.32, tex: [320, 432, (g, p) => {
  drawFill(g, 0, 0, 320, 432, fill, p.id, 1.15);
  g.fillStyle = accent; g.fillRect(0, 0, 320, 46); band(g, 0, 46, 320, 24);
  g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(160, 190, 112, 78, 0, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = accent; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#d7a638'; g.beginPath(); g.ellipse(160, 190, 101, 67, 0, 0, 7); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#9c1016'; fitText(g, tajikProduct(p), 42, 180); g.fillText(tajikProduct(p), 160, 192); g.fillStyle = '#3a3431'; fitText(g, ruOf(p), 20, 165, 500); g.fillText(ruOf(p), 160, 220); if (p.size) { fitText(g, p.size, 19, 90, 700); g.fillText(p.size, 160, 244); }
  const s = g.createLinearGradient(0, 0, 320, 70); for (const [t, a] of [[0, 0], [0.16, 0.45], [0.24, 0.05], [0.66, 0], [0.75, 0.32], [0.82, 0]]) s.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = s; g.fillRect(0, 0, 320, 432);
}], geo: (f) => pillow(0.2, 0.27, 0.08, f ? 12 : 6) });

const tray = (fill: Fill): Def => ({ size: [0.25, 0.15, 0.17], stack: 1, rough: 0.22, tex: [384, 288, (g, p) => {
  drawFill(g, 0, 0, 384, 288, fill, p.id, 1.2); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 12; g.strokeRect(6, 6, 372, 276);
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(82, 96, 220, 96, 12); g.fill(); band(g, 82, 100, 220, 16); g.textAlign = 'center'; g.fillStyle = '#9c1016'; fitText(g, tajikProduct(p), 38, 200); g.fillText(tajikProduct(p), 192, 152); g.fillStyle = '#3a3431'; fitText(g, ruOf(p), 18, 200, 500); g.fillText(ruOf(p), 192, 178);
  const s = g.createLinearGradient(0, 0, 384, 200); for (const [t, a] of [[0, 0], [0.2, 0.4], [0.3, 0.05], [0.7, 0], [0.78, 0.28], [0.85, 0]]) s.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = s; g.fillRect(0, 0, 384, 288);
}], geo: () => { const g = new THREE.BoxGeometry(0.25, 0.17, 0.055); frontOnly(g, [0.1, 0.02]); return g.rotateX(-0.75).translate(0, 0.085, 0); } });

const breadBasket = (R: number, n: number): Def => ({ size: [0.34, 0.21, 0.32], stack: 1, rough: 0.78, double: true, tex: [768, 384, (g, p) => { drawBread(g, 192, 192, 186, p.id); g.fillStyle = '#a3602a'; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, 384, 384); g.globalCompositeOperation = 'source-over'; drawWeave(g, 384, 0, 384, 384, 7, 10); }],
  geo: (f) => sew([...basket(0.34, 0.1, 0.32).map((b) => uvTo(b, 0.51, 0.02, 0.99, 0.98)),
    ...Array.from({ length: n }, (_, i) => uvTo(bread(R, f ? 36 : 20).rotateY(i * 1.7), 0, 0, 0.5, 1).rotateX(0.95 - i * 0.04).translate((rnd(i + n) - 0.5) * 0.04, 0.12, -0.075 + i * 0.052))]) });
/** Лепёшка в упаковке стоит лицом к покупателю. */
const standing = (): Def => ({ size: [0.23, 0.225, 0.1], rough: 0.6, tex: [384, 384, (g, p) => { g.fillStyle = '#a3602a'; g.fillRect(0, 0, 384, 384); drawBread(g, 192, 192, 187, p.id); g.fillStyle = '#b3191d'; g.beginPath(); g.ellipse(192, 192, 92, 50, 0, 0, 7); g.fill(); g.strokeStyle = '#f0cf7c'; g.lineWidth = 5; g.stroke(); g.textAlign = 'center'; g.fillStyle = '#fff'; const t = tajikProduct(p); const i = t.lastIndexOf(' '); fitText(g, t.slice(0, i), 34, 150); g.fillText(t.slice(0, i), 192, 190); fitText(g, t.slice(i + 1), 26, 140); g.fillText(t.slice(i + 1), 192, 218); }],
  geo: (f) => sew([0, 1].map((i) => bread(0.113, f ? 40 : 22).rotateX(PI / 2 - 0.2).translate(0, 0.112, -0.03 + i * 0.035))) });

const PAX: Record<string, [string, string, string]> = { kok: ['#16307e', '#fbfaf4', '#d7a93c'], loy: ['#9c4d24', '#f2dfb8', '#5f2a12'], atlas: ['#b3191d', '#fff6df', '#e2b13c'], sabz: ['#0f6b52', '#fff6df', '#e2b13c'] };
const paint = (c: keyof typeof PAX | string, n: number): Def['tex'] => [512, 256, (g) => { const [a, b, d] = PAX[c]; drawPaxta(g, 0, 0, 512, 256, a, b, d, n); g.fillStyle = b; g.fillRect(0, 0, 512, 9); }];
const teapot = (c: string): Def => ({ size: [0.25, 0.19, 0.16], stack: 1, rough: 0.16, tex: paint(c, 5), geo: (f) => {
  const n = f ? 36 : 20; const pot = turned([[0, 0], [0.045, 0], [0.05, 0.008], [0.076, 0.045], [0.08, 0.075], [0.064, 0.115], [0.04, 0.132], [0.042, 0.137]], n, f ? 26 : 14);
  const lid = turned([[0.043, 0], [0.04, 0.01], [0.02, 0.022], [0.008, 0.026], [0.013, 0.036], [0.01, 0.045], [0, 0.048]], n, 12).translate(0, 0.134, 0);
  const curve = new THREE.CatmullRomCurve3([[0.07, 0.05], [0.1, 0.065], [0.115, 0.1], [0.135, 0.128]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const spout = new THREE.TubeGeometry(curve, f ? 12 : 6, 0.0125, 8); const p = spout.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1.35 - (p.getX(i) - 0.07) * 8; p.setZ(i, p.getZ(i) * k); }
  return sew([pot, dot(lid, 0.02, 0.1), dot(spout, 0.02, 0.1), dot(new THREE.TorusGeometry(0.043, 0.008, 8, f ? 18 : 10, PI * 1.15).rotateZ(PI / 2 - 0.25).translate(-0.075, 0.078, 0), 0.02, 0.1)]).translate(-0.012, 0, 0); } });
const bowl = (c: string, r: number, h: number, stack: number): Def => ({ size: [r * 2, h, r * 2], stack, rough: 0.16, double: true, tex: paint(c, r > 0.08 ? 7 : 5), geo: (f) => { const n = f ? 40 : 22; return sew([turned([[0, 0], [r * 0.42, 0], [r * 0.45, h * 0.1], [r * 0.82, h * 0.42], [r, h]], n, f ? 18 : 10), dot(turned([[r, h], [r * 0.8, h * 0.46], [r * 0.4, h * 0.16], [0, h * 0.13]], n, 10), 0.5, 0.995)]); } });

const cap = (a: string, b: string, c: string, flower: boolean): Def => ({ size: [0.19, 0.13, 0.19], stack: 1, rough: 0.85, tex: [512, 256, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4; i++) { const x = 64 + i * 128; // «бодом» — миндаль, главный узор тоқӣ
    g.strokeStyle = b; g.lineWidth = 6; g.fillStyle = b; g.beginPath(); g.moveTo(x - 26, 128); g.bezierCurveTo(x - 34, 60, x + 40, 48, x + 26, 102); g.bezierCurveTo(x + 18, 136, x - 8, 132, x - 26, 128); g.stroke(); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x - 8 + k * 7, 106 - (k % 2) * 12 - k * 3, 4, 0, 7); g.fill(); }
    if (flower) for (let k = 0; k < 6; k++) { g.fillStyle = [c, '#f0c542', '#fff'][k % 3]; g.beginPath(); g.arc(x + cos(k) * 46, 92 + sin(k) * 40, 9, 0, 7); g.fill(); } }
  g.fillStyle = flower ? c : a; g.fillRect(0, 176, 512, 80); for (let i = 0; i < 16; i++) { g.strokeStyle = b; g.lineWidth = 5; g.beginPath(); g.arc(16 + i * 32, 238, 13, PI, 0); g.stroke(); g.fillStyle = flower ? '#f0c542' : b; g.beginPath(); g.arc(16 + i * 32, 200, 5, 0, 7); g.fill(); }
}], geo: (f) => { const n = f ? 10 : 5; const g = new THREE.CylinderGeometry(0.092, 0.122, 0.1, 4 * n, f ? 8 : 4, true).rotateY(PI / 4); const top = new THREE.SphereGeometry(0.13, 4 * n, 6, 0, 2 * PI, 0, PI / 4).scale(1, 0.75, 1).translate(0, 0.0288, 0); const p = g.attributes.position;
  for (const q of [p, top.attributes.position]) for (let i = 0; i < q.count; i++) { const x = q.getX(i); const z = q.getZ(i); const r = Math.hypot(x, z); if (!r) continue; const t = Math.atan2(z, x); const k = 1 / Math.max(abs(cos(t)), abs(sin(t))); const m = 0.72 * (0.55 + 0.45 * k); q.setX(i, x * m); q.setZ(i, z * m); }
  const u = top.attributes.uv; const tp = top.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, 0.125 + tp.getX(i) * 0.9, 0.58 + tp.getZ(i) * 1.5); return sew([g, top]); } });

const bottle = (c: string): Def => ({ size: [0.085, 0.33, 0.085], stack: 1, rough: 0.07, clear: true, tex: [512, 512, (g, p) => {
  g.clearRect(0, 0, 512, 512); g.fillStyle = 'rgba(168,214,240,.5)'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.32)' : 'rgba(70,140,190,.22)'; g.fillRect(i * 32, 96, 14, 416); } for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(40,110,170,.28)'; g.fillRect(0, 370 + i * 24, 512, 5); }
  g.fillStyle = c; g.fillRect(0, 0, 512, 44); g.fillStyle = shade(c, -0.25); for (let i = 0; i < 64; i++) g.fillRect(i * 8, 0, 3, 40);
  for (const x of [0, 256]) { const q = g.createLinearGradient(0, 200, 0, 350); q.addColorStop(0, c); q.addColorStop(1, shade(c, 0.35)); g.fillStyle = q; g.fillRect(x, 200, 256, 150); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 20, 338); g.lineTo(x + 84, 270); g.lineTo(x + 118, 304); g.lineTo(x + 160, 256); g.lineTo(x + 238, 338); g.fill(); g.textAlign = 'center'; fitText(g, tajikProduct(p), 38, 160); g.fillText(tajikProduct(p), x + 128, 246); band(g, x, 200, 256, 12); band(g, x, 338, 256, 12); }
}], geo: (f) => { const r = 0.0415; return turned([[0, 0.004], [r * 0.7, 0], [r, 0.012], [r, 0.085], [r * 0.93, 0.095], [r, 0.105], [r, 0.2], [r * 0.95, 0.215], [r * 0.98, 0.235], [r * 0.55, 0.285], [r * 0.36, 0.3], [r * 0.36, 0.306], [r * 0.43, 0.306], [r * 0.43, 0.328], [0, 0.33]], f ? 28 : 14).rotateY(-PI / 2); } });
const flacon = (c: string, capc: string, fill: Fill): Def => ({ size: [0.1, 0.23, 0.062], stack: 1, rough: 0.24, tex: [512, 384, (g, p) => {
  const q = g.createLinearGradient(0, 0, 0, 384); q.addColorStop(0, shade(c, 0.2)); q.addColorStop(1, shade(c, -0.12)); g.fillStyle = q; g.fillRect(0, 0, 512, 384); g.fillStyle = capc; g.fillRect(0, 0, 512, 74);
  for (const x of [0, 256]) { g.save(); g.beginPath(); g.roundRect(x + 52, 140, 152, 208, 18); g.clip(); g.fillStyle = '#fffdf8'; g.fillRect(x + 52, 140, 152, 208); g.fillStyle = shade(c, 0.35); g.fillRect(x + 52, 262, 152, 90); drawFill(g, x + 52, 262, 152, 86, fill, p.id, 0.8); g.textAlign = 'center'; g.fillStyle = shade(c, -0.5); const t = tajikProduct(p).split(' '); fitText(g, t[0], 34, 136); g.fillText(t[0], x + 128, 190); if (t[1]) { fitText(g, t.slice(1).join(' '), 28, 136, 600); g.fillText(t.slice(1).join(' '), x + 128, 222); } g.fillStyle = '#555'; g.font = `500 15px ${FONT}`; g.fillText(p.size ?? '', x + 128, 248); g.restore(); }
}], geo: (f) => turned([[0, 0], [0.044, 0], [0.05, 0.01], [0.05, 0.13], [0.044, 0.165], [0.026, 0.18], [0.022, 0.184], [0.025, 0.186], [0.025, 0.226], [0.02, 0.23], [0, 0.23]], f ? 30 : 16).rotateY(-PI / 2).scale(1, 1, 0.62) });
const box = (w: number, h: number, d: number, base: string, fill: Fill, stack?: number): Def => ({ size: [w, h, d], stack, rough: 0.5, tex: [320, Math.round((320 * h) / w), (g, p) => drawPack(g, 0, 0, 320, Math.round((320 * h) / w), label(p, base, fill), 0.12)], geo: () => frontOnly(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), [0.012, 0.5]) });
const carton = (base: string): Def => ({ size: [0.095, 0.25, 0.095], rough: 0.42, stack: 1, tex: [256, 560, (g, p) => { drawPack(g, 0, 0, 256, 560, label(p, base, 'milk'), 0.15); }], geo: () => { const w = 0.095; const g = sew([frontOnly(new THREE.BoxGeometry(w, 0.2, w).translate(0, 0.1, 0), [0.012, 0.5]), dot(new THREE.CylinderGeometry(w * 0.06, w * 0.705, 0.038, 4, 1).rotateY(PI / 4).scale(1, 1, 1).translate(0, 0.219, 0), 0.02, 0.8), dot(new THREE.BoxGeometry(w, 0.016, 0.008).translate(0, 0.24, 0), 0.02, 0.8), dot(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12).rotateX(PI / 3.2).translate(0, 0.222, 0.03), 0.5, 0.01)]); return g; } });

const DEFS: [RegExp, () => Def][] = [
  [/^suv-zulol|^mineral-suv/, () => bottle('#1c6fc4')], [/^suv-kohsor/, () => bottle('#12803c')],
  [/^kulcha-(shirin|yogli)/, standing], [/^paket-zardolu/, () => bag('apricot', '#c4161c')], [/^paket-mayiz/, () => bag('raisin', '#5b1d5e')], [/^paket-bodom/, () => bag('almond', '#12803c')], [/^paket-yongoq/, () => bag('walnut', '#8a5a1c')],
  [/^paket-noxat/, () => bag('chickpea', '#d08a12')], [/^paket-mosh/, () => bag('mung', '#2c6b2a')], [/^paket-devzira|^lazer|^basmati/, () => bag('rice', '#b3191d')], [/^paket-lagmon/, () => bag('noodle', '#d08a12')], [/^penne/, () => bag('pasta', '#1c4f9c')], [/^qovurilgan-pista/, () => bag('pista', '#12803c')],
  [/^lotok-pista/, () => tray('pista')], [/^lotok-findiq/, () => tray('hazel')], [/holva/, () => tray('halva')],
  [/^savat-non|^obi-non/, () => breadBasket(0.135, 3)], [/^savat-fatir/, () => breadBasket(0.12, 4)], [/^savat-kulcha/, () => breadBasket(0.085, 5)],
  [/^nabot/, () => ({ size: [0.32, 0.15, 0.24], stack: 1, rough: 0.35, double: true, tex: [768, 384, (g, p) => { drawWeave(g, 384, 0, 384, 384, 7, 8); const q = g.createLinearGradient(0, 0, 384, 384); q.addColorStop(0, '#fff3c0'); q.addColorStop(0.5, '#f2c454'); q.addColorStop(1, '#d99a24'); g.fillStyle = q; g.fillRect(0, 0, 384, 384); for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.4)' : 'rgba(190,120,20,.28)'; g.beginPath(); const x = rnd(p.id + i) * 384; const y = rnd(i + 99) * 384; g.moveTo(x, y); g.lineTo(x + 40, y + 10); g.lineTo(x + 16, y + 44); g.fill(); } }], geo: (f: boolean) => sew([...basket(0.32, 0.085, 0.24).map((b) => uvTo(b, 0.51, 0.02, 0.99, 0.98)), ...Array.from({ length: f ? 46 : 26 }, (_, i) => uvTo(new THREE.OctahedronGeometry(f ? 0.023 : 0.029, 0).scale(1, 0.8 + rnd(i) * 0.6, 1).rotateX(rnd(i + 3) * 6).rotateZ(rnd(i + 8) * 6).translate((rnd(i + 20) - 0.5) * 0.27, 0.085 + rnd(i + 40) * 0.04, (rnd(i + 60) - 0.5) * 0.19), 0, 0, 0.49, 1))]) }) as Def],
  [/^sut-vatan/, () => carton('#2f7fc9')], [/^qatiq-vatan/, () => carton('#2e9b5b')], [/^sut-(3|2)/, () => carton('#4fa3e0')], [/^kefir/, () => carton('#48b08a')], [/^bodomli/, () => carton('#c99a5b')],
  [/^choy-kabud|^kok-choy/, () => box(0.13, 0.19, 0.08, '#1f6b34', 'leaf')], [/^choy-siyoh|^qora-choy/, () => box(0.13, 0.19, 0.08, '#b98212', 'leaf')],
  [/^choynak-kok/, () => teapot('kok')], [/^choynak-loy/, () => teapot('loy')], [/^kosa-atlas/, () => bowl('atlas', 0.092, 0.082, 2)], [/^kosa-sabz/, () => bowl('sabz', 0.092, 0.082, 2)], [/^piyola/, () => bowl('kok', 0.058, 0.056, 3)],
  [/^lagan/, () => ({ size: [0.31, 0.3, 0.11], stack: 1, rough: 0.16, tex: [512, 512, (g) => { g.fillStyle = '#16307e'; g.fillRect(0, 0, 512, 512); const ring = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, r, 0, 7); g.fill(); }; ring(250, '#fbfaf4'); ring(238, '#1b3f97'); for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI; g.save(); g.translate(256 + cos(a) * 198, 256 + sin(a) * 198); g.rotate(a + PI / 2); g.fillStyle = i % 2 ? '#39b3b8' : '#fbfaf4'; g.beginPath(); g.moveTo(0, -34); g.quadraticCurveTo(26, 4, 0, 34); g.quadraticCurveTo(-26, 4, 0, -34); g.fill(); g.fillStyle = '#16307e'; g.beginPath(); g.arc(0, 4, 7, 0, 7); g.fill(); g.restore(); } ring(152, '#fbfaf4'); ring(144, '#39b3b8'); ring(134, '#fbfaf4'); for (let i = 0; i < 12; i++) { g.save(); g.translate(256, 256); g.rotate((i * PI) / 6); g.fillStyle = i % 2 ? '#16307e' : '#d7a93c'; g.beginPath(); g.ellipse(0, -80, 17, 46, 0, 0, 7); g.fill(); g.restore(); } ring(30, '#b3191d'); ring(14, '#fbfaf4'); }], geo: (f: boolean) => { const g = turned([[0, 0.006], [0.085, 0.006], [0.15, 0.032], [0.155, 0.032], [0.09, 0], [0, 0]], f ? 48 : 26); const p = g.attributes.position; const a = g.attributes.uv; for (let i = 0; i < p.count; i++) a.setXY(i, 0.5 + p.getX(i) / 0.312, 0.5 - p.getZ(i) / 0.312); return g.rotateX(PI / 2 - 0.28).translate(0, 0.15, -0.03); } }) as Def],
  [/^koza/, () => ({ size: [0.19, 0.29, 0.16], stack: 1, rough: 0.72, tex: [512, 384, (g) => { g.fillStyle = '#b5633a'; g.fillRect(0, 0, 512, 384); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(255,210,170,.08)' : 'rgba(70,20,0,.08)'; g.fillRect(rnd(i) * 512, rnd(i + 7) * 384, 70, 3); } for (const [y, h] of [[150, 46], [222, 30]]) { g.fillStyle = '#f0dcb0'; g.fillRect(0, y - 7, 512, 4); g.fillRect(0, y + h + 3, 512, 4); g.strokeStyle = '#f0dcb0'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 32; i++) g.lineTo(i * 16, y + (i % 2 ? 4 : h - 4)); g.stroke(); } }], geo: (f: boolean) => sew([turned([[0, 0], [0.045, 0], [0.072, 0.05], [0.083, 0.11], [0.064, 0.17], [0.033, 0.21], [0.031, 0.25], [0.043, 0.28], [0.038, 0.282], [0.02, 0.24]], f ? 32 : 18, f ? 30 : 16), dot(new THREE.TorusGeometry(0.048, 0.008, 8, 14, PI).rotateZ(-PI / 2).translate(0.036, 0.21, 0), 0.1, 0.1)]) }) as Def],
  [/^toqi-chust/, () => cap('#17181c', '#fdfcf6', '#fff', false)], [/^toqi-gulduzi/, () => cap('#a3162e', '#f5d98a', '#16305e', true)], [/^toqi-sabz/, () => cap('#0f5f43', '#f5d98a', '#7a1438', true)],
  [/^shampun-gul/, () => flacon('#e58ab0', '#ffffff', 'flower')], [/^shampun-alaf/, () => flacon('#86bf5e', '#2f6b2c', 'leaf')], [/^shampun$/, () => flacon('#3f8fd0', '#f4f6f8', 'drop')], [/^dush/, () => flacon('#35b6c4', '#0e6f86', 'drop')], [/^losyon/, () => flacon('#f3ead8', '#d7a638', 'flower')], [/^suyuq-sovun/, () => flacon('#b58ad0', '#ffffff', 'flower')], [/^balzam/, () => flacon('#f0b04a', '#8a4b12', 'flower')],
  [/^idish/, () => flacon('#a6d63a', '#e8461e', 'drop')], [/^oyna/, () => flacon('#4aa5ee', '#15407c', 'drop')], [/^oqart/, () => flacon('#f5f7fa', '#1c5fb0', 'drop')], [/^kir-geli/, () => flacon('#7a3fb0', '#f2b22c', 'drop')],
];
const shapes = new Map<string, Geo>();
/** Готовый вид товара или null, если для него хватает обычной упаковки. */
export function ownGoods(p: Product): Own | null {
  const i = DEFS.findIndex(([re]) => re.test(p.slug));
  if (i < 0 || p.images[0]) return null;
  const d = DEFS[i][1]();
  const get = (fine: boolean) => { const k = `${i}|${fine}`; if (!shapes.has(k)) { const g = d.geo(fine); g.deleteAttribute('color'); shapes.set(k, g); } return shapes.get(k)!; };
  const [w, h, draw] = d.tex;
  return { geometry: get(true), shelf: get(false), size: d.size, stack: d.stack ?? 0, material: new THREE.MeshStandardMaterial({ map: canvas(w, h, (g) => draw(g, p)), roughness: d.rough ?? 0.6, metalness: d.metal ?? 0, transparent: !!d.clear, side: d.double ? THREE.DoubleSide : THREE.FrontSide }) };
}
