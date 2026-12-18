import type { L10n, Lang, Section } from '../api/types';
import { canvasTexture } from './textures';

// Оформление зала: таджикские узоры, вывески и плакаты. Всё рисуется кодом, картинок нет.
const FONT = '"Rubik Variable", sans-serif';
type G = CanvasRenderingContext2D;
export const RED = '#c4161c';
export const GREEN = '#12803c';
const GOLD = '#e2b13c';
const CREAM = '#fbf3de';

/** Названия отделов по-таджикски. На сервере их нет, поэтому словарь по slug; новый отдел покажет русское имя. */
const TJ: Record<string, string> = {
  kirish: 'Даромадгоҳ', mevalar: 'Меваҳо', sabzavotlar: 'Сабзавот', tarozi: 'Тарозу', non: 'Нон ва кулчаҳо', sut: 'Маҳсулоти ширӣ', gosht: 'Гӯшт ва ҳасиб',
  muzlatilgan: 'Яхкардашуда', 'oziq-ovqat': 'Хӯрокворӣ', 'choy-qahva': 'Чой ва қаҳва', shokolad: 'Шириниҳо', gazaklar: 'Газакҳо', energetiklar: 'Чойи хунук',
  sharbatlar: 'Шарбатҳо', ichimliklar: 'Об ва нӯшокиҳо', gigiyena: 'Гигиенаи шахсӣ', 'maishiy-kimyo': 'Маводи шустушӯй', bolalar: 'Барои кӯдакон',
  'uy-hayvonlari': 'Барои ҳайвонот', kanselyariya: 'Лавозимоти хаттӣ', kassalar: 'Хазина', milliy: 'Маҳсулоти ватанӣ', hunarmandlik: 'Ҳунарҳои дастӣ',
};
export const tajikName = (s: Section) => TJ[s.slug] ?? s.name.ru ?? s.name.uz;
export const secondName = (n: L10n, lang: Lang) => n[lang] ?? n.ru ?? n.uz;

function star(g: G, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
}
/** Корона и семь звёзд, как на флаге. */
function crown(g: G, x: number, y: number, r: number, color = GOLD) {
  g.fillStyle = color;
  for (let i = 0; i < 7; i++) { const a = Math.PI + ((i + 0.5) * Math.PI) / 7; star(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.95, r * 0.13); }
  g.beginPath(); g.roundRect(x - r * 0.5, y + r * 0.2, r, r * 0.13, r * 0.05); g.fill();
  g.beginPath(); g.moveTo(x - r * 0.48, y + r * 0.16);
  for (const c of [-0.32, 0, 0.32]) { const h = c ? 0.3 : 0.46; g.quadraticCurveTo(x + (c - 0.15) * r, y - h * 0.4 * r, x + c * r, y - h * r); g.quadraticCurveTo(x + (c + 0.15) * r, y - h * 0.4 * r, x + (c + 0.16) * r, y + r * 0.1); }
  g.lineTo(x + r * 0.48, y + r * 0.16); g.closePath(); g.fill();
}
function rosette(g: G, x: number, y: number, r: number, [a, b, c, d]: string[], n = 8) {
  g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  for (const [k, q, col] of [[0, 1, a], [0.5, 0.68, b]] as const) {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(((i + k) * 2 * Math.PI) / n); g.beginPath(); g.ellipse(0, -r * q * 0.56, r * q * 0.2, r * q * 0.36, 0, 0, 7); g.fill(); g.restore(); }
  }
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill();
  g.fillStyle = a; g.beginPath(); g.arc(x, y, r * 0.1, 0, 7); g.fill();
}
/** Кайма сюзане: розетки и ромбы между двумя зубчатыми полосами. */
function frieze(g: G, x: number, y: number, w: number, h: number, step = h * 1.5) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#8e1c1a'; g.fillRect(x, y, w, h);
  const e = h * 0.15;
  for (const [yy, s] of [[y, 1], [y + h, -1]] as const) {
    g.fillStyle = CREAM; g.fillRect(x, s > 0 ? yy : yy - e, w, e);
    const t = step / 6;
    for (let i = 0; i * t < w; i++) { g.fillStyle = i % 2 ? '#1f5f7a' : GREEN; g.beginPath(); g.moveTo(x + i * t, yy + s * e); g.lineTo(x + (i + 0.5) * t, yy + s * e * 0.15); g.lineTo(x + (i + 1) * t, yy + s * e); g.fill(); }
  }
  const m = y + h / 2; const R = h * 0.3;
  for (let i = 0; i * step < w + step; i++) {
    const cx = x + (i + 0.5) * step;
    rosette(g, cx, m, R, i % 2 ? [CREAM, '#e9a13a', '#1f5f7a', '#b8321f'] : [GOLD, CREAM, '#b8321f', '#1f5f7a']);
    const dx = cx + step / 2; const q = h * 0.2;
    for (const [k, col] of [[1, CREAM], [0.72, GREEN], [0.4, GOLD]] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(dx, m - q * k); g.lineTo(dx + q * 0.62 * k, m); g.lineTo(dx, m + q * k); g.lineTo(dx - q * 0.62 * k, m); g.fill(); }
  }
  g.restore();
}
/** Одна повторяющаяся кайма 3×1. */
export const friezeTexture = () => canvasTexture(768, 256, (g) => frieze(g, 0, 0, 768, 256, 384), [1, 1]);

/** Атлас (икат): вложенные ромбы с «перистыми» краями. */
function ikat(g: G, w: number, h: number, sets: string[][], cols: number, rows: number) {
  const cw = w / cols; const rh = h / rows;
  for (let c = 0; c < cols; c++) {
    const pal = sets[c % sets.length];
    g.fillStyle = pal[0]; g.fillRect(c * cw, 0, cw + 1, h);
    for (let y = 0; y < h; y += 3) {
      const t = ((y / rh + (c % 2) * 0.5) % 1 + 1) % 1;
      const tri = 1 - Math.abs(t * 2 - 1);
      for (let k = 1; k < pal.length; k++) {
        const edge = tri * 1.12 - (k - 1) * 0.2;
        if (edge <= 0) continue;
        const jag = (((y * 7 + k * 13 + c * 5) % 11) / 11 - 0.5) * 0.09;
        const q = Math.min(0.5, edge * 0.5 + jag) * cw * 0.94;
        if (q > 0) { g.fillStyle = pal[k]; g.fillRect((c + 0.5) * cw - q, y, q * 2, 3); }
      }
    }
  }
}
const ATLAS = [['#8e1c1a', CREAM, '#1c4f7c', GOLD, '#c4161c', CREAM], ['#16405f', GOLD, '#8e1c1a', CREAM, GREEN, GOLD]];
export const ikatTexture = () => canvasTexture(384, 512, (g) => ikat(g, 384, 512, ATLAS, 2, 2), [1, 1]);
export const hangingTexture = (i: number) => canvasTexture(384, 640, (g) => {
  ikat(g, 384, 640, i % 2 ? [['#5b1d5e', CREAM, GOLD, '#c4161c', '#16405f', CREAM], ['#0f5a4a', CREAM, '#c4161c', GOLD, '#5b1d5e', CREAM]] : ATLAS, 3, 2);
  g.lineWidth = 22; g.strokeStyle = '#6b1412'; g.strokeRect(11, 11, 362, 618); g.lineWidth = 5; g.strokeStyle = GOLD; g.strokeRect(25, 25, 334, 590);
});
/** Настенное сюзане. */
export const suzaniTexture = (i: number) => canvasTexture(768, 512, (g) => {
  g.fillStyle = i % 2 ? '#f6ead0' : '#7a1715'; g.fillRect(0, 0, 768, 512);
  const pal = i % 2 ? ['#c4161c', '#e08a2c', '#16405f', '#f1dcae'] : [GOLD, CREAM, GREEN, '#a32a20'];
  rosette(g, 384, 256, 150, pal, 12); g.lineWidth = 9; g.strokeStyle = pal[0]; g.beginPath(); g.arc(384, 256, 162, 0, 7); g.stroke();
  for (const x of [130, 638]) for (const y of [140, 372]) { rosette(g, x, y, 66, pal); }
  g.lineWidth = 7; g.strokeStyle = GREEN;
  for (const s of [-1, 1]) for (const q of [-1, 1]) { g.beginPath(); g.moveTo(384 + s * 170, 256 + q * 60); g.bezierCurveTo(384 + s * 230, 256 + q * 10, 384 + s * 200, 256 + q * 190, 384 + s * 120, 256 + q * 205); g.stroke(); }
  frieze(g, 0, 0, 768, 52, 78); frieze(g, 0, 460, 768, 52, 78);
});

/** Резное дерево: восьмиконечные звёзды («гиреҳ»). */
export const girihTexture = () => canvasTexture(512, 512, (g) => {
  // «Звезда и крест»: восьмиконечные звёзды касаются лучами, между ними — кресты
  const wood = g.createLinearGradient(0, 0, 512, 512); wood.addColorStop(0, '#7d4f29'); wood.addColorStop(0.5, '#8a5a30'); wood.addColorStop(1, '#7d4f29');
  g.fillStyle = '#3a200e'; g.fillRect(0, 0, 512, 512);
  const path = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 16; i++) { const q = i % 2 ? r * 0.765 : r; const a = (i * Math.PI) / 8; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
  for (const [w, c, d] of [[20, '#1f1006', 5], [17, wood, 0], [4, '#c08d55', -4]] as const) { g.lineWidth = w; g.strokeStyle = c; for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) { path(x * 128 + d, y * 128 + d, 64); g.stroke(); } }
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) {
    g.fillStyle = '#8a5a30'; path(x * 128, y * 128, 27); g.fill(); g.fillStyle = (x + y) % 2 ? '#a3342a' : '#2f6b45'; path(x * 128, y * 128, 13); g.fill();
    const cx = x * 128 + 64; const cy = y * 128 + 64; g.fillStyle = '#8a5a30'; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? 8 : 25; const a = (i * Math.PI) / 4; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.fill();
  }
}, [1, 1]);

export const wallTexture = () => canvasTexture(64, 256, (g) => {
  g.fillStyle = '#e4d3b2'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#cdb68d'; g.fillRect(0, 206, 64, 50);
  g.fillStyle = '#8a5a34'; g.fillRect(0, 201, 64, 6); g.fillRect(0, 246, 64, 10);
});

function flag(g: G, w: number, h: number, upright: boolean) {
  // Красная, белая и зелёная полосы 2:3:2. Вертикальный флаг: полосы вдоль полотна.
  const L = upright ? w : h;
  const put = (from: number, len: number, c: string) => { g.fillStyle = c; if (upright) g.fillRect(from * L, 0, len * L + 1, h); else g.fillRect(0, from * L, w, len * L + 1); };
  put(0, 2 / 7, '#cc0000'); put(2 / 7, 3 / 7, '#ffffff'); put(5 / 7, 2 / 7, '#006600');
  crown(g, w / 2, h / 2 + L * 0.04, L * 0.18, '#d99a10');
  const fold = g.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 8; i++) fold.addColorStop(i / 8, i % 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.07)');
  g.fillStyle = fold; g.fillRect(0, 0, w, h);
}
export const flagTexture = (upright: boolean) => (upright ? canvasTexture(256, 512, (g) => flag(g, 256, 512, true)) : canvasTexture(640, 320, (g) => flag(g, 640, 320, false)));

/** Белая доска с красной и зелёной дугой — основа всех вывесок. */
function plate(g: G, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, r); g.clip();
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h);
  const band = (y0: number, s: 1 | -1, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0); g.lineTo(w, y0 + s * h * 0.26); g.quadraticCurveTo(w / 2, y0 + s * h * 0.06, 0, y0 + s * h * 0.26); g.fill(); };
  band(0, 1, '#cc0000'); band(h, -1, '#0c7034');
}
const fit = (g: G, text: string, weight: string, size: number, width: number) => { let s = size; do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > width && s > 14); };
export const signTexture = (s: Section, lang: Lang) => canvasTexture(768, 224, (g) => {
  plate(g, 768, 224, 26);
  crown(g, 78, 122, 44); crown(g, 690, 122, 44);
  g.textAlign = 'center'; g.fillStyle = '#9c1016';
  const t = tajikName(s).toUpperCase(); fit(g, t, '800', 68, 500); g.fillText(t, 384, 124);
  g.fillStyle = '#2b2829'; const u = secondName(s.name, lang); fit(g, u, '500', 38, 480); g.fillText(u, 384, 168);
});
/** Широкая вывеска: крупная строка, подпись, кайма по краям. */
export const bannerTexture = (title: string, sub: string) => canvasTexture(1280, 320, (g) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, 1280, 320);
  frieze(g, 0, 0, 1280, 50, 75); frieze(g, 0, 270, 1280, 50, 75);
  crown(g, 120, 172, 62); crown(g, 1160, 172, 62);
  g.textAlign = 'center'; g.fillStyle = '#a5131a'; fit(g, title, '900', 104, 900); g.fillText(title, 640, sub ? 172 : 198);
  if (sub) { g.fillStyle = GREEN; fit(g, sub, '700', 52, 880); g.fillText(sub, 640, 238); }
});
export const counterTexture = () => canvasTexture(1024, 384, (g) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, 1024, 384);
  frieze(g, 0, 0, 1024, 84, 128); frieze(g, 0, 300, 1024, 84, 128);
  crown(g, 130, 206, 66);
  g.textAlign = 'center'; g.fillStyle = '#a5131a'; g.font = `800 50px ${FONT}`; g.fillText('СУПЕРМАРКЕТИ', 590, 172);
  fit(g, 'ТОҶИКИСТОН', '900', 98, 700); g.fillText('ТОҶИКИСТОН', 590, 262);
});

export interface PosterText { title: string; sub: string; kind: 'sale' | 'taste' | 'local' | 'hills' | 'santa' }
export const posterTexture = ({ title, sub, kind }: PosterText) => canvasTexture(384, 560, (g) => {
  g.fillStyle = kind === 'sale' ? '#ffd21f' : kind === 'local' ? '#f3f7e6' : CREAM; g.fillRect(0, 0, 384, 560);
  if (kind === 'hills') {
    const sky = g.createLinearGradient(0, 150, 0, 420); sky.addColorStop(0, '#a9d3ee'); sky.addColorStop(1, '#eaf5f7'); g.fillStyle = sky; g.fillRect(0, 130, 384, 430);
    for (const [c, y, k] of [['#8fa9bd', 300, 1], ['#5f7f93', 350, 1.6]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 470); for (let x = 0; x <= 384; x += 48) g.lineTo(x, y - Math.abs(Math.sin((x * k) / 60)) * 90); g.lineTo(384, 470); g.fill(); }
    g.fillStyle = '#fff'; for (const x of [78, 196, 300]) { g.beginPath(); g.moveTo(x - 26, 246); g.lineTo(x, 212); g.lineTo(x + 26, 246); g.lineTo(x + 8, 240); g.lineTo(x - 6, 250); g.fill(); }
    g.fillStyle = '#3f8d3c'; g.beginPath(); g.moveTo(0, 450); g.quadraticCurveTo(190, 390, 384, 450); g.lineTo(384, 560); g.lineTo(0, 560); g.fill();
  } else if (kind === 'local') {
    const ball = (x: number, y: number, r: number, c: string, c2: string) => { const q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, c2); q.addColorStop(1, c); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    ball(104, 384, 72, '#1d5a24', '#4f9c45'); g.strokeStyle = '#123d18'; g.lineWidth = 7; for (const k of [-0.6, -0.2, 0.2, 0.6]) { g.beginPath(); g.ellipse(104, 384, 70 * Math.abs(k), 70, 0, k > 0 ? -1.57 : 1.57, k > 0 ? 1.57 : 4.71); g.stroke(); }
    ball(262, 396, 60, '#d99a1c', '#ffe07a'); ball(176, 438, 38, '#b3151b', '#ff6a5c'); ball(226, 452, 32, '#b3151b', '#ff6a5c'); ball(312, 448, 34, '#d65f0a', '#ffb457');
    g.strokeStyle = '#c99a2e'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(330, 470); g.lineTo(322 + i * 10, 270 + (i % 2) * 18); g.stroke(); g.fillStyle = '#dba935'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(322 + i * 10, 268 + k * 13 + (i % 2) * 18, 5, 9, 0.3, 0, 7); g.fill(); } }
  } else if (kind === 'santa') {
    // Дед Мороз: красная шуба, белая борода, мешок с подарками, снег
    g.fillStyle = '#dbe8f4'; g.fillRect(0, 130, 384, 336); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 97) % 384, 140 + ((i * 53) % 300), 3, 0, 7); g.fill(); }
    g.fillStyle = '#7a4a26'; g.beginPath(); g.ellipse(290, 410, 62, 58, 0, 0, 7); g.fill(); g.fillStyle = '#c4161c'; g.fillRect(268, 330, 34, 30); g.fillStyle = '#e2b13c'; g.fillRect(280, 330, 10, 30);
    g.fillStyle = '#b3141b'; g.beginPath(); g.moveTo(120, 466); g.lineTo(150, 300); g.lineTo(234, 300); g.lineTo(262, 466); g.fill();
    g.fillStyle = '#fff'; g.fillRect(186, 300, 14, 166); g.fillRect(116, 452, 150, 14);
    g.fillStyle = '#f2c9a8'; g.beginPath(); g.arc(192, 262, 38, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(150, 262); g.quadraticCurveTo(192, 380, 234, 262); g.quadraticCurveTo(192, 300, 150, 262); g.fill(); g.beginPath(); g.ellipse(192, 282, 26, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#b3141b'; g.beginPath(); g.moveTo(152, 240); g.quadraticCurveTo(192, 170, 244, 214); g.lineTo(232, 240); g.fill(); g.fillStyle = '#fff'; g.fillRect(150, 232, 86, 14); g.beginPath(); g.arc(246, 214, 11, 0, 7); g.fill();
    g.fillStyle = '#222'; for (const x of [178, 206]) { g.beginPath(); g.arc(x, 256, 3.5, 0, 7); g.fill(); } g.fillStyle = '#e88a7a'; g.beginPath(); g.arc(192, 266, 7, 0, 7); g.fill();
  } else crown(g, 192, 388, 88, kind === 'sale' ? '#c4161c' : GOLD);
  frieze(g, 0, 0, 384, 44, 66); frieze(g, 0, 516, 384, 44, 66);
  g.textAlign = 'center'; g.fillStyle = kind === 'local' ? '#0c6a30' : '#a5131a';
  if (kind === 'santa') g.font = `italic 900 60px ${FONT}`;
  title.split('\n').forEach((l, i) => { fit(g, l, '900', 64, 336); g.fillText(l, 192, 124 + i * 62); });
  g.fillStyle = kind === 'hills' || kind === 'sale' ? '#a5131a' : GREEN; g.fillRect(0, 466, 384, 50);
  g.fillStyle = '#fff'; fit(g, sub, '700', 28, 350); g.fillText(sub, 192, 501);
});

/** Вымпел с узором и короной, снизу — острый край. */
export const pennantTexture = () => canvasTexture(320, 512, (g) => {
  g.beginPath(); g.moveTo(0, 0); g.lineTo(320, 0); g.lineTo(320, 380); g.lineTo(160, 510); g.lineTo(0, 380); g.closePath(); g.clip();
  ikat(g, 320, 512, ATLAS, 4, 3); g.fillStyle = GOLD; g.fillRect(44, 44, 232, 300); g.fillStyle = CREAM; g.fillRect(52, 52, 216, 284);
  g.fillStyle = RED; g.fillRect(52, 52, 216, 62); g.fillStyle = GREEN; g.fillRect(52, 274, 216, 62); crown(g, 160, 212, 62);
  g.lineWidth = 10; g.strokeStyle = GOLD; g.beginPath(); g.moveTo(0, 0); g.lineTo(320, 0); g.lineTo(320, 380); g.lineTo(160, 510); g.lineTo(0, 380); g.closePath(); g.stroke();
});

export const weaveTexture = () => canvasTexture(128, 64, (g) => {
  g.fillStyle = '#7d5226'; g.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const c = g.createLinearGradient(0, y * 16, 0, y * 16 + 16); c.addColorStop(0, '#8d602f'); c.addColorStop(0.4, '#d3a262'); c.addColorStop(1, '#7a4f25'); g.fillStyle = c; g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 - 15, y * 16 + 1, 30, 14, 7); g.fill(); if (y % 2 && x === 3) { g.beginPath(); g.roundRect(-15, y * 16 + 1, 30, 14, 7); g.fill(); } }
}, [1, 1]);

/** Вид на город: горы, жилые дома песочного цвета, деревья. Рисунок повторяется вдоль фасада. */
export const streetTexture = () => canvasTexture(2048, 384, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#8fc1e6'); sky.addColorStop(1, '#eef4f4'); g.fillStyle = sky; g.fillRect(0, 0, 2048, 384);
  g.fillStyle = '#bccbd5'; g.beginPath(); g.moveTo(0, 310); for (let x = 0; x <= 2048; x += 32) g.lineTo(x, 150 - Math.abs(Math.sin((x * 5 * Math.PI) / 2048)) * 70 - (x % 64 ? 9 : 0)); g.lineTo(2048, 310); g.fill();
  let x = 0;
  for (let i = 0; x < 2030; i++) {
    const w = Math.min([210, 300, 170, 250][i % 4], 2048 - x); const h = [190, 150, 225, 170][i % 4]; const y = 300 - h;
    const [wall, dark, light] = [['#d8c096', '#b99d6e', '#efdfbd'], ['#cbb48c', '#a98f64', '#e6d4ae'], ['#e0cba4', '#bfa477', '#f4e8cb']][i % 3];
    const sh = g.createLinearGradient(x, 0, x + w, 0); sh.addColorStop(0, wall); sh.addColorStop(0.9, wall); sh.addColorStop(1, dark); g.fillStyle = sh; g.fillRect(x, y, w - 6, h);
    g.fillStyle = light; g.fillRect(x - 3, y - 4, w, 9); g.fillStyle = dark; g.fillRect(x - 1, y + 5, w - 4, 3);
    const rows = Math.round(h / 38); const cols = Math.floor((w - 20) / 27); const rh = (h - 16) / rows;
    for (let b = 0; b < rows; b++) {
      const wy = y + 15 + b * rh;
      if (b) { g.fillStyle = light; g.fillRect(x, wy - 6, w - 6, 2); }
      for (let a = 0; a < cols; a++) {
        const wx = x + 12 + a * 27; const arch = b === 0 ? 7 : 1; const top = b === rows - 1;
        g.fillStyle = light; g.beginPath(); g.roundRect(wx - 2, wy - 2, 18, rh - 13, [arch + 1, arch + 1, 0, 0]); g.fill();
        g.fillStyle = top ? '#4c5d68' : ['#6d8797', '#5c7586', '#7f97a4'][(a * 3 + b + i) % 3]; g.beginPath(); g.roundRect(wx, wy, 14, rh - 16, [arch, arch, 0, 0]); g.fill();
        g.fillStyle = light; g.fillRect(wx + 6, wy, 1.6, rh - 16);
        if (!top && b && (a + i) % 4 === 1) { g.fillStyle = dark; g.fillRect(wx - 4, wy + rh - 20, 22, 8); }
      }
    }
    x += w;
  }
  g.fillStyle = '#c9c4b6'; g.fillRect(0, 298, 2048, 18); g.fillStyle = '#85898c'; g.fillRect(0, 316, 2048, 68); g.fillStyle = '#b5b2a8'; g.fillRect(0, 313, 2048, 4);
  g.fillStyle = '#f4f4f0'; for (let i = 0; i < 32; i++) g.fillRect(i * 64, 346, 32, 3);
  for (let i = 0; i < 17; i++) {
    const tx = 60 + i * 120 + ((i * 37) % 30); const s = 0.75 + ((i * 29) % 10) / 28;
    g.fillStyle = '#6d4f33'; g.fillRect(tx - 2, 262, 4, 44);
    for (let k = 0; k < 34; k++) { const a = k * 2.4; const r = Math.sqrt(k / 34) * 27 * s; g.fillStyle = ['#3d6b33', '#4d7f3e', '#5d9149', '#33602b'][(k * 7) % 4]; g.beginPath(); g.arc(tx + Math.cos(a) * r * 0.9, 246 - 8 * s + Math.sin(a) * r * 1.15, 8.5 * s, 0, 7); g.fill(); }
  }
  // Зима: снег на крышах и карнизах, сугробы, белые кроны, бледное небо
  g.fillStyle = 'rgba(235,242,250,.35)'; g.fillRect(0, 0, 2048, 300);
  x = 0;
  for (let i = 0; x < 2030; i++) {
    const w = Math.min([210, 300, 170, 250][i % 4], 2048 - x); const hh = [190, 150, 225, 170][i % 4]; const y = 300 - hh;
    g.fillStyle = '#f7f9fc'; g.beginPath(); g.moveTo(x - 4, y - 2); for (let k = 0; k <= w; k += 12) g.lineTo(x + k, y - 9 - Math.sin(k * 0.3 + i) * 3); g.lineTo(x + w, y + 4); g.lineTo(x - 4, y + 4); g.fill();
    x += w;
  }
  g.fillStyle = '#eef3f8'; g.fillRect(0, 296, 2048, 22);
  g.fillStyle = '#dfe6ee'; g.fillRect(0, 318, 2048, 66); g.fillStyle = 'rgba(120,128,138,.35)'; for (const y of [336, 362]) g.fillRect(0, y, 2048, 7);
  for (let k = 0; k < 40; k++) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(k * 52 + 20, 312, 34, 9, 0, 0, 7); g.fill(); }
  for (let t = 0; t < 17; t++) { const tx = 60 + t * 120 + ((t * 37) % 30); const sc = 0.75 + ((t * 29) % 10) / 28; for (let k = 0; k < 9; k++) { g.fillStyle = 'rgba(250,252,255,.92)'; g.beginPath(); g.ellipse(tx + (k - 4) * 5 * sc, 230 - 10 * sc + Math.abs(k - 4) * 4 * sc, 9 * sc, 4 * sc, 0, 0, 7); g.fill(); } }
}, [2, 1]);
