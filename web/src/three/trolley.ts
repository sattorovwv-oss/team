import { type Box, DOOR_W, entranceX, type Layout, OUTSIDE, rayBox, type Vec2 } from './layout';

/** От покупателя до ручки тележки, м. Свою держим дальше, чтобы она была видна от первого лица. */
export const HOLD = 1.16;
/** То же у других покупателей: столько, чтобы руки доставали до ручки. */
export const ARM = 0.56;
// Концы тележки вдоль хода, считая от ручки
const REAR = -0.14;
const NOSE = 0.8;
const WALL = 0.1; // рамы окон и плакаты выступают из стен
const TURN = 1.9; // дальше вбок тележка не отъезжает, рад

/** Точка тележки на полу: f — метров вперёд от ручки, side — от −1 (левый край) до 1 (правый). */
function spot(x: number, z: number, a: number, f: number, side: number, hold: number): Vec2 {
  const w = side * (0.3 - (0.08 * (f - REAR)) / (NOSE - REAR)); // к носу тележка уже
  return { x: x - Math.sin(a) * (hold + f) + Math.cos(a) * w, z: z - Math.cos(a) * (hold + f) - Math.sin(a) * w };
}
const EDGE = [REAR, 0.17, 0.48, NOSE].flatMap((f) => [-1, 0, 1].map((side) => [f, side] as const));

/** Насколько тележка торчит сквозь стены зала: сдвиг, который вернёт её внутрь. */
export function overrun(l: Layout, x: number, z: number, a: number, hold = HOLD): Vec2 {
  const c = [spot(x, z, a, REAR, -1, hold), spot(x, z, a, REAR, 1, hold), spot(x, z, a, NOSE, -1, hold), spot(x, z, a, NOSE, 1, hold)];
  const fix = (v: number[], size: number) => Math.max(0, WALL - Math.min(...v)) - Math.max(0, Math.max(...v) - (size - WALL));
  // На улице и в проёме дверей тележка может быть дальше фасада: там тротуар
  const door = entranceX(l.entrance ? [l.entrance] : [], l.width);
  const out = z > l.height - 0.3 || Math.abs(x - door) < DOOR_W / 2;
  return { x: fix(c.map((p) => p.x), l.width), z: fix(c.map((p) => p.z), out ? l.height + OUTSIDE : l.height) };
}

/** Задевает ли тележка полку, кассу или весы. */
export const hits = (boxes: Box[], x: number, z: number, a: number, hold = HOLD) =>
  EDGE.some(([f, side]) => {
    const p = spot(x, z, a, f, side, hold);
    return boxes.some((b) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1);
  });

/** Наименьший поворот в сторону side (1 — влево, −1 — вправо), при котором тележка никого не задевает. */
function fit(boxes: Box[], x: number, z: number, yaw: number, side: number, from: number, hold: number): number {
  for (let t = from; t <= TURN; t += 0.1) {
    if (hits(boxes, x, z, yaw + side * t, hold)) continue;
    if (t === from) return t;
    // Уточняем угол, чтобы тележка отъезжала плавно, а не ступеньками.
    let no = t - 0.1;
    let yes = t;
    for (let i = 0; i < 4; i++) { const m = (no + yes) / 2; if (hits(boxes, x, z, yaw + side * m, hold)) no = m; else yes = m; }
    return yes;
  }
  // Узкий проход: тележка помещается только вдоль него, под меньшим углом.
  return from > 0 ? fit(boxes, x, z, yaw, side, 0, hold) : Infinity;
}

/** Куда отвести тележку от полок и касс: угол от взгляда, + влево, − вправо. now — где она сейчас. */
export function steer(l: Layout, x: number, z: number, yaw: number, now: number, hold = HOLD): number {
  const near = l.solids.filter((b) => x > b.x0 - 2.5 && x < b.x1 + 2.5 && z > b.z0 - 2.5 && z < b.z1 + 2.5);
  const free = Math.min(...near.map((b) => rayBox({ x, y: 0.7, z }, { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, b)));
  // Свою тележку отводим от полки заранее, чтобы не закрывала товар под прицелом.
  const least = hold !== HOLD ? 0 : Math.min(1, Math.max(0, (2.5 - free) / 0.8)) * 0.6;
  const side = now < 0 ? -1 : 1;
  const same = fit(near, x, z, yaw, side, least, hold);
  const other = fit(near, x, z, yaw, -side, least, hold);
  // Сторону меняем, только если там заметно просторнее, иначе тележка металась бы туда-сюда.
  if (other < same - 0.6) return -side * other;
  return side * (same === Infinity ? least : same);
}
