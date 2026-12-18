import type { L10n } from './api/types';
import face1 from './assets/face1.jpg';
import face2 from './assets/face2.jpg';
import face3 from './assets/face3.jpg';
import hero1 from './assets/hero1.jpg';
import hero2 from './assets/hero2.jpg';
import hero3 from './assets/hero3.jpg';

/** Персонажи, из которых выбирает покупатель. Имя можно поменять здесь. */
export const HEROES: { name: L10n; photo: string; face: string }[] = [
  { name: { uz: 'Koʻk kurtka', ru: 'Синяя куртка', en: 'Blue jacket' }, photo: hero1, face: face1 },
  { name: { uz: 'Qora kurtka', ru: 'Чёрная куртка', en: 'Black jacket' }, photo: hero2, face: face2 },
  { name: { uz: 'Oq koʻylak', ru: 'Белая рубашка', en: 'White shirt' }, photo: hero3, face: face3 },
];

const KEY = 'tojikiston.hero';
export function savedHero() {
  try { const n = Number(localStorage.getItem(KEY)); return n in HEROES ? n : 0; } catch { return 0; }
}
export function saveHero(n: number) {
  try { localStorage.setItem(KEY, String(n)); } catch { /* без хранилища выбор проживёт до перезагрузки */ }
}

// Сервер передаёт другим покупателям только id и место. Персонажа кладём в id: остаток первого числа от деления на 4.
export const withHero = (n: number, hero: number) => n - (n % 4) + hero;
export const heroOf = (id: string) => (parseInt(id, 10) % 4) % HEROES.length || 0;
