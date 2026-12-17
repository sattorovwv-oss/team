import type { Cart, CartLine, Product } from './api/types';

// Корзина до входа: живёт в браузере и после входа переезжает в аккаунт.
const KEY = 'korzinka.guestCart';
const round3 = (n: number) => Math.round(n * 1000) / 1000;

function read(): [number, number][] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x): x is [number, number] => Array.isArray(x) && Number.isFinite(x[0]) && x[1] > 0) : [];
  } catch { return []; }
}
function write(list: [number, number][]) {
  try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list)); else localStorage.removeItem(KEY); } catch { /* без хранилища корзина проживёт до перезагрузки */ }
}

/** Цена строки — те же правила, что на сервере (server/src/common/pricing.ts). */
function lineOf(p: Product, quantity: number): CartLine {
  const freeUnits = p.promoType === 'one_plus_one' && p.unit === 'piece' ? Math.floor(quantity / 2) : 0;
  const lineTotal = Math.round(p.price * (quantity - freeUnits));
  const regular = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price;
  return { id: p.id, productId: p.id, product: p, quantity, lineTotal, savings: Math.round(regular * quantity) - lineTotal, freeUnits, available: p.stock >= quantity };
}

let memory: [number, number][] | null = null;
const current = () => (memory ??= read());
export const guest = {
  lines: () => current(),
  cart(products: Map<number, Product>): Cart {
    const items = current().flatMap(([id, q]) => { const p = products.get(id); return p ? [lineOf(p, q)] : []; });
    const subtotal = items.reduce((s, l) => s + l.lineTotal, 0);
    return { items, summary: { positions: items.length, units: items.reduce((s, l) => s + (l.product.unit === 'piece' ? l.quantity : 1), 0), subtotal, savings: items.reduce((s, l) => s + l.savings, 0), deliveryFee: 0, freeDeliveryFrom: 0, total: subtotal } };
  },
  set(id: number, quantity: number) {
    const list = current().filter(([x]) => x !== id);
    const at = current().findIndex(([x]) => x === id);
    if (quantity > 0) list.splice(at < 0 ? list.length : at, 0, [id, round3(quantity)]);
    memory = list;
    write(list);
  },
  add(id: number, quantity: number) { guest.set(id, (current().find(([x]) => x === id)?.[1] ?? 0) + quantity); },
  clear() { memory = []; write([]); },
};
