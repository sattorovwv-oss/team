import { create } from 'zustand';
import { api, ApiError } from './api/client';
import type { Spot } from './api/types';
import { withHero } from './heroes';
import { player, useStore } from './store';

/** Другой покупатель: x, z, yaw — где он нарисован сейчас, to — куда идёт, left — за сколько секунд дойдёт. */
interface Walker { x: number; z: number; yaw: number; to: Spot; left: number }

// Паузы между запросами, мс
const NEAR = 500; // в зале есть кто-то ещё
const ALONE = 3000; // никого нет или пропала связь
const MISSING = 60_000; // сервер такого запроса не знает
const AWAY = 240_000; // вкладку свернули так давно, что человек считается ушедшим
const JUMP = 6; // метров за раз: так далеко не ходят, это перенос к кассе

/** Места меняются каждый кадр, поэтому живут вне React. useCrowd меняется, только когда кто-то вошёл или вышел. */
export const walkers = new Map<string, Walker>();
export const useCrowd = create<string[]>(() => []);

const SHIRTS = ['#2f6fd6', '#2e9b5b', '#f0b429', '#7d4cc9', '#f07a2b', '#16a0a8', '#ece7dc', '#dd5a93'];
/** Цвет точки на карте берём из id: на всех экранах он одинаковый. */
export const shirtOf = (id: string) => SHIRTS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % SHIRTS.length];

/** gap — сколько секунд прошло с прошлого ответа. */
function meet(list: Spot[], gap: number) {
  for (const id of walkers.keys()) if (!list.some((s) => s.id === id)) walkers.delete(id);
  // Дорогу растягиваем чуть дольше паузы между ответами, иначе человек будет замирать в ожидании следующего.
  const left = Math.min(1.5, Math.max(0.65, gap * 1.3));
  for (const s of list) {
    const w = walkers.get(s.id);
    if (!w || Math.hypot(s.x - w.x, s.y - w.z) > JUMP) walkers.set(s.id, { x: s.x, z: s.y, yaw: s.angle, to: s, left: 0 });
    else if (s.x !== w.to.x || s.y !== w.to.y || s.angle !== w.to.angle) { w.to = s; w.left = left; }
  }
  const ids = [...walkers.keys()];
  if (ids.join() !== useCrowd.getState().join()) useCrowd.setState(ids, true);
}

/** Ведёт человека к последнему известному месту ровным шагом. Возвращает, сколько метров он прошёл. */
export function walk(w: Walker, dt: number) {
  const k = w.left > dt ? dt / w.left : 1;
  w.left = Math.max(0, w.left - dt);
  const dx = (w.to.x - w.x) * k;
  const dz = (w.to.y - w.z) * k;
  const turn = w.to.angle - w.yaw;
  w.x += dx;
  w.z += dz;
  w.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
  return Math.hypot(dx, dz);
}

const [A, B] = crypto.getRandomValues(new Uint32Array(2));
/** Свой id; в нём закодирован выбранный персонаж, поэтому обновляется при отправке места. */
export let ID = `${A}-${B}`;
const round = (n: number) => Math.round(n * 100) / 100;
/** Что у человека в руках, зашито во вторую часть id: 0 — ничего, 1 — тележка, 2 — корзинка. */
const CARRY = { none: 0, cart: 1, basket: 2 } as const;
export const carryOf = (id: string): 'none' | 'cart' | 'basket' => (['none', 'cart', 'basket'] as const)[(parseInt(id.split('-')[1], 10) % 4) % 3] ?? 'none';
const here = (): Spot => ({ id: (ID = `${withHero(A, useStore.getState().hero)}-${B - (B % 4) + CARRY[useStore.getState().carry]}`), x: round(player.x), y: round(player.z), angle: round(Math.atan2(Math.sin(player.heading), Math.cos(player.heading))) });

/** Покупатель вошёл в зал: сообщаем серверу, где он, и получаем остальных. Возвращает функцию выхода. */
export function join() {
  let timer = 0;
  let out = false;
  let fails = 0;
  let awake = Date.now();
  let last = awake;
  const tick = async () => {
    const start = Date.now();
    if (!document.hidden) awake = start;
    let pause = ALONE;
    try {
      const list = start - awake > AWAY ? [] : await api.presence(here());
      if (out) return;
      fails = 0;
      meet(list, (Date.now() - last) / 1000);
      last = Date.now();
      if (walkers.size) pause = NEAR;
    } catch (e) {
      if (out) return;
      const missing = e instanceof ApiError && e.status === 404;
      if (missing) pause = MISSING;
      if (missing || ++fails > 3) meet([], 0);
    }
    timer = window.setTimeout(tick, Math.max(0, pause - (Date.now() - start)));
  };
  void tick();
  return () => { out = true; clearTimeout(timer); meet([], 0); };
}
