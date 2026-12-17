import { create } from 'zustand';
import { api } from './api/client';
import type { Spot } from './api/types';
import { player } from './store';

/** Другой покупатель: x, z, yaw — где он нарисован сейчас, to — куда идёт, left — за сколько секунд дойдёт. */
interface Walker { x: number; z: number; yaw: number; to: Spot; left: number }
/** Связь между покупателями: отдаём своё место, получаем остальных. every и alone — паузы в мс, когда рядом кто-то есть и когда никого. */
interface Link { every: number; alone: number; send(me: Spot): Promise<Spot[]> }

const GONE = 3000; // столько мс окно может молчать, прежде чем его человек исчезнет
const AWAY = 240_000; // вкладку свернули надолго — человек ушёл
const JUMP = 6; // метров за раз: так далеко не ходят, это перенос к кассе

/** Окна одного браузера видят друг друга и без сервера. */
function tabs(): Link {
  const seen = new Map<string, { spot: Spot; at: number }>();
  const channel = new BroadcastChannel('korzinka.hall');
  channel.onmessage = (e: MessageEvent<Spot>) => seen.set(e.data.id, { spot: e.data, at: Date.now() });
  return {
    every: 100, alone: 1000,
    async send(me) {
      channel.postMessage(me);
      for (const [id, s] of seen) if (Date.now() - s.at > GONE) seen.delete(id);
      return [...seen.values()].map((s) => s.spot);
    },
  };
}

// Людей с других компьютеров знает только сервер. Включить, когда в API появится POST /presence (API_REQUESTS.md, п. 14).
const link: Link = import.meta.env.VITE_PRESENCE === '1' ? { every: 500, alone: 3000, send: api.presence } : tabs();

/** Места меняются каждый кадр, поэтому живут вне React. useCrowd меняется, только когда кто-то вошёл или вышел. */
export const walkers = new Map<string, Walker>();
export const useCrowd = create<string[]>(() => []);

const SHIRTS = ['#2f6fd6', '#2e9b5b', '#f0b429', '#7d4cc9', '#f07a2b', '#16a0a8', '#ece7dc', '#dd5a93'];
/** Цвет одежды берём из id: на всех экранах человек одет одинаково. Красный оставлен кассиру. */
export const shirtOf = (id: string) => SHIRTS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % SHIRTS.length];

function meet(list: Spot[]) {
  for (const id of walkers.keys()) if (!list.some((s) => s.id === id)) walkers.delete(id);
  for (const s of list) {
    const w = walkers.get(s.id);
    if (!w || Math.hypot(s.x - w.x, s.y - w.z) > JUMP) walkers.set(s.id, { x: s.x, z: s.y, yaw: s.angle, to: s, left: 0 });
    else if (s.x !== w.to.x || s.y !== w.to.y || s.angle !== w.to.angle) { w.to = s; w.left = (link.every * 1.5) / 1000; }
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

const ID = crypto.getRandomValues(new Uint32Array(2)).join('-');
const round = (n: number) => Math.round(n * 100) / 100;

/** Покупатель вошёл в зал. Возвращает функцию выхода. */
export function join() {
  let timer = 0;
  let out = false;
  let fails = 0;
  let awake = Date.now();
  const tick = async () => {
    if (!document.hidden) awake = Date.now();
    const me = { id: ID, x: round(player.x), y: round(player.z), angle: round(Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw))) };
    const list = Date.now() - awake > AWAY ? [] : await link.send(me).catch(() => null);
    if (out) return;
    fails = list ? 0 : fails + 1;
    if (list || fails > 3) meet(list ?? []);
    timer = window.setTimeout(tick, walkers.size ? link.every : link.alone);
  };
  void tick();
  return () => { out = true; clearTimeout(timer); meet([]); };
}
