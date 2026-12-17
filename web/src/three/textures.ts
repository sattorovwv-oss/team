import * as THREE from 'three';
import type { Lang, Product } from '../api/types';
import { num, pick, priceUnit } from '../i18n';
import { tajikProduct } from './goods';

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
    const tones = ['#bd9270', '#b38866', '#c29877', '#b88d6b'];
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 256;
      const y = (i >> 1) * 256;
      g.fillStyle = tones[i];
      g.fillRect(x, y, 256, 256);
    }
    noise(g, 512, 512, 260, ['rgba(255,225,200,.045)', 'rgba(60,30,15,.05)'], 26);
    g.strokeStyle = 'rgba(96,66,44,.85)';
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
    const yellow = p.promoType !== 'none' || p.id % 3 !== 0;
    g.fillStyle = yellow ? '#ffd52e' : '#fffdf8';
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
    g.font = `600 27px ${FONT}`;
    g.fillText(tajikProduct(p), 10, top + 24, 300);
    price(g, p, lang, 308, 128, promo ? 60 : 72);
  });

/** Меловая табличка над фруктами и овощами. */
export const boardTexture = (p: Product, lang: Lang) =>
  canvasTexture(320, 230, (g) => {
    g.fillStyle = '#15161a'; g.fillRect(0, 0, 320, 230);
    const yellow = p.promoType !== 'none';
    g.fillStyle = yellow ? '#ffdf3a' : '#26282a'; g.fillRect(12, 12, 296, 206);
    g.fillStyle = yellow ? '#2b2829' : '#fffdf8';
    g.textAlign = 'left';
    g.font = `600 34px ${FONT}`;
    g.fillText(tajikProduct(p), 28, 58, 264);
    const promo = pick(lang, p.promoLabel);
    if (promo) { g.fillStyle = '#b5161d'; g.font = `italic 800 26px ${FONT}`; g.fillText(promo, 28, 92, 264); g.fillStyle = '#2b2829'; }
    price(g, p, lang, 294, 196, 92);
  });

export const shadowTexture = () =>
  canvasTexture(128, 128, (g) => {
    g.filter = 'blur(10px)';
    g.fillStyle = 'rgba(20,10,5,.8)';
    g.fillRect(22, 22, 84, 84);
  });
