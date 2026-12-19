import * as THREE from 'three';
import { beep } from '../sound';
import { player, useStore } from '../store';
import { type Layout, PLAYER_R, type Rack, RACK_H, rayBox, toWorld, type Vec2 } from './layout';

// Холодильник со стеклянными дверцами. Дверца открывается и закрывается по E; товар берут только через открытую.

const LEAF = 0.75; // примерная ширина дверцы, м
export const LEAF_BOTTOM = 0.13;
export const LEAF_TOP = RACK_H - 0.03;
const OPEN = 1.66; // открытая дверца стоит чуть дальше прямого угла
const AWAY = 3.5; // отошли дальше — дверца закрывается сама, как в магазине
const ROOM = 0.14; // на столько покупатель отступает от открывающейся дверцы

/** Дверцы по длине холодильника: n штук по step метров, вместе — span. */
export function leafSplit(len: number) {
  const span = len - 0.1;
  const n = Math.max(1, Math.round(span / LEAF));
  return { span, n, step: span / n };
}
/** Плоскость дверец: чуть впереди полок, ценники остаются за стеклом. */
export const faceOf = (r: Rack) => r.depth / 2 + 0.035;

export interface Door {
  key: string; rack: Rack; side: 1 | -1; w: number;
  /** От петли створка идёт вдоль лицевой стороны (+1) или против неё (−1). Соседние дверцы открываются в разные стороны. */
  dir: 1 | -1;
  hinge: Vec2; along: Vec2; out: Vec2;
  /** Петля с поворотом лицевой стороны: в этой системе закрытая створка лежит вдоль x, наружу — +z. */
  matrix: THREE.Matrix4;
}

function build(r: Rack): Door[] {
  const { span, n, step } = leafSplit(r.len);
  const face = faceOf(r);
  const o = toWorld(r, 0, 0);
  const vec = (lx: number, lz: number) => { const p = toWorld(r, lx, lz); return { x: p.x - o.x, z: p.z - o.z }; };
  const rack = new THREE.Matrix4().makeRotationY(r.turned ? Math.PI / 2 : 0).setPosition(r.x, 0, r.z);
  const out: Door[] = [];
  for (const side of [1, -1] as const) {
    const turn = new THREE.Matrix4().makeRotationY(side === 1 ? 0 : Math.PI);
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? -1 : 1;
      const u = dir === 1 ? -span / 2 + i * step + 0.004 : -span / 2 + (i + 1) * step - 0.004;
      out.push({
        key: `${r.id}|${side}|${i}`, rack: r, side, w: step - 0.008, dir,
        hinge: toWorld(r, side * u, side * face), along: vec(side, 0), out: vec(0, side),
        matrix: rack.clone().multiply(turn).multiply(new THREE.Matrix4().makeTranslation(u, 0, face)),
      });
    }
  }
  return out;
}

const cache = new WeakMap<Layout, Door[]>();
export function doorsOf(layout: Layout) {
  let list = cache.get(layout);
  if (!list) cache.set(layout, (list = layout.racks.filter((r) => r.style === 'cooler').flatMap(build)));
  return list;
}

/** Состояние дверцы живёт по ключу: каталог обновляется раз в минуту, и открытая дверца не должна захлопнуться. */
const leaves = new Map<string, { open: boolean; angle: number }>();
export const angleOf = (key: string) => leaves.get(key)?.angle ?? 0;
export const isOpen = (key: string) => !!leaves.get(key)?.open;

export function toggleDoor(key: string) {
  const l = leaves.get(key) ?? { open: false, angle: 0 };
  leaves.set(key, l);
  l.open = !l.open;
  if (l.open) beep('open', useStore.getState().settings);
}

/** Где свободный край створки, если она открыта на угол a. */
function edge(d: Door, a: number): Vec2 {
  const c = d.dir * d.w * Math.cos(a);
  const s = d.w * Math.sin(a);
  return { x: d.hinge.x + d.along.x * c + d.out.x * s, z: d.hinge.z + d.along.z * c + d.out.z * s };
}

/** Дверца под прицелом ближе far метров. Закрытая стоит перед товаром, поэтому сквозь неё товар не взять. */
export function aimDoor(layout: Layout, eye: THREE.Vector3, dir: THREE.Vector3, far: number) {
  let best: { key: string; open: boolean; t: number } | null = null;
  for (const d of doorsOf(layout)) {
    const e = edge(d, angleOf(d.key));
    const t = rayBox(eye, dir, {
      x0: Math.min(d.hinge.x, e.x) - 0.03, x1: Math.max(d.hinge.x, e.x) + 0.03,
      z0: Math.min(d.hinge.z, e.z) - 0.03, z1: Math.max(d.hinge.z, e.z) + 0.03, y0: LEAF_BOTTOM, y1: LEAF_TOP,
    });
    if (t < (best?.t ?? far)) best = { key: d.key, open: isOpen(d.key), t };
  }
  return best;
}

/** Сквозь открытую створку не пройти. */
export function doorBlocks(layout: Layout, x: number, z: number) {
  for (const d of doorsOf(layout)) {
    const a = angleOf(d.key);
    if (a < 0.05) continue;
    const e = edge(d, a);
    const vx = e.x - d.hinge.x;
    const vz = e.z - d.hinge.z;
    const k = Math.min(1, Math.max(0, ((x - d.hinge.x) * vx + (z - d.hinge.z) * vz) / (vx * vx + vz * vz)));
    if (Math.hypot(x - d.hinge.x - vx * k, z - d.hinge.z - vz * k) < PLAYER_R) return true;
  }
  return false;
}

/** Стоит ли точка за закрытой дверцей холодильника. */
export function behindClosed(layout: Layout, p: { x: number; z: number }) {
  for (const r of layout.racks) {
    if (r.style !== 'cooler') continue;
    const lx = r.turned ? r.z - p.z : p.x - r.x;
    const lz = r.turned ? p.x - r.x : p.z - r.z;
    if (Math.abs(lx) > r.len / 2 || Math.abs(lz) > r.depth / 2 + 0.05) continue;
    const side = lz >= 0 ? 1 : -1;
    const { span, n, step } = leafSplit(r.len);
    const i = Math.min(n - 1, Math.max(0, Math.floor((side * lx + span / 2) / step)));
    return !isOpen(`${r.id}|${side}|${i}`);
  }
  return false;
}

/**
 * Открывающаяся дверца не проходит сквозь покупателя: он отступает, а створка ждёт, пока он отойдёт.
 * Возвращает, до какого угла створка может открыться сейчас.
 */
function stepBack(layout: Layout, d: Door, a: number, dt: number) {
  const px = player.x - d.hinge.x;
  const pz = player.z - d.hinge.z;
  const ahead = px * d.out.x + pz * d.out.z;
  const phi = Math.atan2(ahead, (px * d.along.x + pz * d.along.z) * d.dir);
  let r = Math.hypot(px, pz);
  const reach = d.w + ROOM;
  // Покупатель уже далеко, сбоку или створка его миновала — ей ничего не мешает
  if (r >= reach || r < 0.05 || ahead < -0.05 || phi < a - 0.05 || phi > OPEN + 0.35) return OPEN;
  const k = Math.min(reach - r, dt * 4) / r;
  const x = player.x + px * k;
  const z = player.z + pz * k;
  if (!layout.blocked(x, z)) { Object.assign(player, { x, z }); r *= 1 + k; }
  return r >= reach ? OPEN : phi - Math.asin(Math.min(1, 0.12 / r));
}

/** Каждый кадр: дверцы открываются плавно, закрываются с глухим стуком. */
export function moveDoors(layout: Layout, dt: number) {
  for (const d of doorsOf(layout)) {
    const l = leaves.get(d.key);
    if (!l || (!l.open && !l.angle)) continue;
    const far = Math.hypot(player.x - d.hinge.x, player.z - d.hinge.z) > AWAY;
    if (l.open && far) l.open = false;
    if (l.open) {
      const next = l.angle + (OPEN - l.angle) * (1 - Math.exp(-dt * 8));
      const limit = l.angle < OPEN - 0.01 ? stepBack(layout, d, l.angle, dt) : OPEN;
      l.angle = Math.max(l.angle, Math.min(next, limit));
      if (OPEN - l.angle < 0.002) l.angle = OPEN;
    } else {
      l.angle = Math.max(0, l.angle - dt * 4.2);
      if (!l.angle && !far) beep('close', useStore.getState().settings);
    }
  }
}
