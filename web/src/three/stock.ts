import * as THREE from 'three';
import { inCart, useStore } from '../store';
import { behindClosed } from './doors';

/** Штука товара на полке. Из одной стопки (col) сначала берут ту, у которой order меньше: переднюю верхнюю. */
export interface ShelfItem { m: THREE.Matrix4; col: string; order: number }
interface ShelfSide { key: string; productId: number; items: ShelfItem[]; size: [number, number, number]; heap: boolean; shown: number; redraw(i: number): void }
/** Штука товара в тележке. home — её место на полке, туда она и вернётся. */
export interface Piece { uid: number; productId: number; home: { key: string; i: number; at: THREE.Matrix4 } | null; from: THREE.Matrix4 | null; leaving: 'shelf' | 'paid' | null; instant: boolean }

const sides = new Map<string, ShelfSide>();
const hidden = new Map<string, Set<number>>();
/** Всё, что сейчас в тележке или летит. Меняется вне React, версия растёт при каждой перемене. */
export const basket = { pieces: [] as Piece[], version: 0 };
/** Откуда и куда смотрит покупатель. Обновляется каждый кадр. */
export const view = { eye: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) };
const FAR = 6;
let uid = 0;

export const isHidden = (key: string, i: number) => !!hidden.get(key)?.has(i);
export function registerSide(side: ShelfSide) {
  sides.set(side.key, side);
  return () => { if (sides.get(side.key) === side) sides.delete(side.key); };
}
function setHidden(key: string, i: number, on: boolean) {
  const set = hidden.get(key) ?? new Set<number>();
  hidden.set(key, set);
  if (on) set.add(i); else set.delete(i);
  sides.get(key)?.redraw(i);
}

const v = new THREE.Vector3();
const w = new THREE.Vector3();
/** Ближайшая к прицелу штука, которую можно взять, не разрушив стопку. */
function pickItem(productId: number) {
  let best: { side: ShelfSide; i: number; cost: number } | null = null;
  const { layout } = useStore.getState();
  for (const side of sides.values()) {
    if (side.productId !== productId) continue;
    for (let i = 0; i < side.shown; i++) {
      if (isHidden(side.key, i)) continue;
      v.setFromMatrixPosition(side.items[i].m); v.y += side.size[1] / 2;
      w.copy(v).sub(view.eye);
      const along = w.dot(view.dir);
      // За закрытой дверцей холодильника штуку берём, только если другой нет
      const cost = (along > 0 ? Math.sqrt(Math.max(0, w.lengthSq() - along * along)) + along * 0.05 : 10 + w.length()) + (layout && behindClosed(layout, v) ? 100 : 0);
      if (!best || cost < best.cost) best = { side, i, cost };
    }
  }
  if (!best) return null;
  const { side } = best;
  let { i } = best;
  for (let guard = 0; guard < 6; guard++) {
    v.setFromMatrixPosition(side.items[i].m);
    let over = -1;
    for (let k = 0; k < side.shown; k++) {
      if (k === i || isHidden(side.key, k)) continue;
      if (side.heap) {
        w.setFromMatrixPosition(side.items[k].m);
        if (w.y > v.y + side.size[1] * 0.35 && Math.hypot(w.x - v.x, w.z - v.z) < side.size[0] * 0.95) { over = k; break; }
      } else if (side.items[k].col === side.items[i].col && side.items[k].order < side.items[over < 0 ? i : over].order) over = k;
    }
    if (over < 0) break;
    i = over;
  }
  return { side, i };
}

let seen = false;      // корзину уже загрузили: дальше каждая новая штука летит с полки. То, что берёт сам покупатель, летит всегда
let paidCart: unknown; // корзина, которую только что оплатили; ждём свежую с сервера
/** Приводит полки и тележку в соответствие с корзиной. */
function sync() {
  const s = useStore.getState();
  if (paidCart !== undefined) { if (s.cart === paidCart) return; paidCart = undefined; }
  if (!s.cart && !s.pending.size) { if (!basket.pieces.some((p) => !p.leaving)) { seen = false; return; } }
  const ids = new Set([...basket.pieces.map((p) => p.productId), ...(s.cart?.items.map((l) => l.productId) ?? []), ...s.pending.keys()]);
  let changed = false;
  for (const id of ids) {
    const product = s.products.get(id);
    const step = product?.weightStep || 1;
    const want = Math.round(inCart(s, id) / step);
    const have = basket.pieces.filter((p) => p.productId === id && !p.leaving);
    for (let n = have.length; n < want; n++) {
      const hit = pickItem(id);
      const at = hit?.side.items[hit.i].m ?? null;
      if (hit) setHidden(hit.side.key, hit.i, true);
      const near = at && v.setFromMatrixPosition(at).distanceTo(view.eye) < FAR;
      basket.pieces.push({ uid: ++uid, productId: id, home: hit && at ? { key: hit.side.key, i: hit.i, at } : null, from: near ? at : null, leaving: null, instant: !seen && !s.pending.has(id) });
      changed = true;
    }
    for (let n = have.length; n > want; n--) { have[n - 1].leaving = 'shelf'; changed = true; }
  }
  if (s.cart) seen = true;
  if (changed) basket.version++;
}
useStore.subscribe((s, old) => { if (s.cart !== old.cart || s.pending !== old.pending) sync(); });

/** Штука долетела до полки или исчезла. */
export function pieceGone(p: Piece) {
  if (p.leaving === 'shelf' && p.home) setHidden(p.home.key, p.home.i, false);
  basket.pieces = basket.pieces.filter((x) => x !== p);
}
/** Покупку оплатили: тележка пустеет, но места на полке остаются пустыми. */
export function markSold() {
  paidCart = useStore.getState().cart;
  basket.pieces.forEach((p) => { if (!p.leaving) p.leaving = 'paid'; });
  basket.version++;
}
