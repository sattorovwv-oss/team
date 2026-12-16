import * as THREE from 'three';
import type { Lang, Product, Section } from '../api/types';
import { num, pick, priceUnit } from '../i18n';

const FONT = '"Rubik Variable", sans-serif';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const noise = (g: CanvasRenderingContext2D, w: number, h: number, n: number, colors: string[], r: number) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.ellipse(Math.random() * w, Math.random() * h, r * (0.4 + Math.random()), r * (0.2 + Math.random() * 0.5), Math.random() * 3, 0, 7);
    g.fill();
  }
};

export const floorTexture = (w: number, h: number) =>
  canvasTexture(512, 512, (g) => {
    const tones = ['#a07a64', '#99735d', '#a5806a', '#9c7661'];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 256;
      const y = (i >> 1) * 256;
      g.fillStyle = tones[i];
      g.fillRect(x, y, 256, 256);
    }
    noise(g, 512, 512, 260, ['rgba(255,225,200,.045)', 'rgba(60,30,15,.05)'], 26);
    g.strokeStyle = 'rgba(62,38,28,.75)';
    g.lineWidth = 4;
    g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 0, 256, 256); g.strokeRect(0, 256, 256, 256); g.strokeRect(256, 256, 256, 256);
  }, [w / 1.2, h / 1.2]);

export const ceilingTexture = (w: number, h: number) =>
  canvasTexture(256, 256, (g) => {
    g.fillStyle = '#45413e';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#918b85';
      g.fillRect(i * 64, 0, 13, 256);
      g.fillStyle = '#a39c95';
      g.fillRect(0, i * 64, 256, 13);
    }
  }, [w / 0.8, h / 0.8]);

export const wallTexture = () =>
  canvasTexture(64, 256, (g) => {
    g.fillStyle = '#cdb59c'; g.fillRect(0, 0, 64, 256);
    g.fillStyle = '#3f4142'; g.fillRect(0, 176, 64, 80);
    g.fillStyle = '#2e2f30'; g.fillRect(0, 174, 64, 4);
  });

export const crateTexture = () =>
  canvasTexture(256, 128, (g) => {
    g.fillStyle = '#6b4632'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#b98d62'; g.lineWidth = 3;
    for (let x = 0; x <= 256; x += 32) for (let y = 0; y <= 128; y += 32) {
      g.beginPath(); g.moveTo(x, y + 16); g.lineTo(x + 16, y); g.lineTo(x + 32, y + 16); g.lineTo(x + 16, y + 32); g.closePath(); g.stroke();
    }
  }, [4, 1]);

function price(g: CanvasRenderingContext2D, p: Product, lang: Lang, right: number, base: number, size: number) {
  const s = num(p.price);
  const cut = s.lastIndexOf(' ');
  const big = cut > 0 ? s.slice(0, cut) : s;
  const small = cut > 0 ? s.slice(cut + 1) : '';
  g.textAlign = 'left';
  g.font = `italic 800 ${size}px ${FONT}`;
  const wb = g.measureText(big).width;
  const us = size * 0.26;
  g.font = `italic 800 ${size * 0.5}px ${FONT}`;
  const wsm = g.measureText(small).width;
  g.font = `500 ${us}px ${FONT}`;
  const wu = g.measureText(priceUnit(lang, p.unit)).width;
  const x = right - wb - Math.max(wsm, wu) - size * 0.06;
  g.font = `italic 800 ${size}px ${FONT}`;
  g.fillText(big, x, base);
  g.font = `italic 800 ${size * 0.5}px ${FONT}`;
  g.fillText(small, x + wb + size * 0.06, base - size * 0.35);
  g.font = `500 ${us}px ${FONT}`;
  g.fillText(priceUnit(lang, p.unit), x + wb + size * 0.06, base);
}

/** Ценник на кромке полки. */
export const tagTexture = (p: Product, lang: Lang) =>
  canvasTexture(320, 136, (g) => {
    const promo = pick(lang, p.promoLabel);
    const yellow = p.promoType === 'super_narx';
    g.fillStyle = yellow ? '#ffdf3a' : '#fffdf8';
    g.fillRect(0, 0, 320, 136);
    let top = 8;
    if (promo) {
      if (!yellow) { g.fillStyle = '#d8232a'; g.fillRect(0, 0, 320, 34); }
      g.fillStyle = yellow ? '#b5161d' : '#fff';
      g.font = `italic 800 23px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(promo, 10, 25, 300);
      top = 36;
    }
    g.fillStyle = '#2b2829';
    g.textAlign = 'left';
    g.font = `500 20px ${FONT}`;
    g.fillText(pick(lang, p.name), 10, top + 20, 300);
    price(g, p, lang, 308, 128, promo ? 66 : 78);
  });

/** Меловая табличка над фруктами и овощами. */
export const boardTexture = (p: Product, lang: Lang) =>
  canvasTexture(320, 230, (g) => {
    g.fillStyle = '#d8232a'; g.fillRect(0, 0, 320, 230);
    const yellow = p.promoType !== 'none';
    g.fillStyle = yellow ? '#ffdf3a' : '#26282a'; g.fillRect(12, 12, 296, 206);
    g.fillStyle = yellow ? '#2b2829' : '#fffdf8';
    g.textAlign = 'left';
    g.font = `600 34px ${FONT}`;
    g.fillText(pick(lang, p.name), 28, 58, 264);
    const promo = pick(lang, p.promoLabel);
    if (promo) { g.fillStyle = '#b5161d'; g.font = `italic 800 26px ${FONT}`; g.fillText(promo, 28, 92, 264); g.fillStyle = '#2b2829'; }
    price(g, p, lang, 294, 196, 92);
  });

export const signTexture = (s: Section, lang: Lang) =>
  canvasTexture(768, 224, (g) => {
    g.fillStyle = '#d8232a';
    g.beginPath(); g.roundRect(4, 4, 760, 216, [70, 110, 70, 110]); g.fill();
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.roundRect(14, 14, 740, 196, [62, 100, 62, 100]); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = `italic 800 72px ${FONT}`;
    g.fillText(pick(lang, s.name), 384, 112, 670);
    g.font = `500 42px ${FONT}`;
    g.fillText(pick(lang === 'ru' ? 'uz' : 'ru', s.name), 384, 172, 670);
  });

export const posterTexture = (title: string, sub: string, bg: string, fg: string) =>
  canvasTexture(384, 560, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 384, 560);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(330, 470, 210, 0, 7); g.fill();
    g.fillStyle = fg; g.textAlign = 'left';
    g.font = `800 40px ${FONT}`; g.fillText('korzinka', 34, 76);
    g.font = `italic 800 66px ${FONT}`;
    title.split('\n').forEach((l, i) => g.fillText(l, 34, 200 + i * 74, 320));
    g.font = `500 28px ${FONT}`;
    g.fillText(sub, 34, 380, 320);
  });

export const shadowTexture = () =>
  canvasTexture(128, 128, (g) => {
    g.filter = 'blur(10px)';
    g.fillStyle = 'rgba(20,10,5,.8)';
    g.fillRect(22, 22, 84, 84);
  });

export const streetTexture = () =>
  canvasTexture(1024, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#dfe9f0'); sky.addColorStop(0.75, '#f5f4ef'); sky.addColorStop(1, '#cfd3d4');
    g.fillStyle = sky; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 12; i++) {
      const x = i * 90 - 10;
      const h = 80 + ((i * 53) % 80);
      g.fillStyle = ['#d9cbb6', '#c9d0d4', '#e0d3c3'][i % 3];
      g.fillRect(x, 206 - h, 82, h);
      g.fillStyle = 'rgba(80,110,130,.45)';
      for (let a = 0; a < 4; a++) for (let b = 0; b < h / 26 - 1; b++) g.fillRect(x + 10 + a * 18, 214 - h + b * 24, 10, 13);
    }
    g.fillStyle = '#8f9599'; g.fillRect(0, 206, 1024, 34);
    g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) g.fillRect(i * 68, 221, 34, 3);
  });
