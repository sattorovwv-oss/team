import type { Product, Section, StoreMap } from '../api/types';
import { isChilled, isCold, isProduce } from './visuals';

// План из API: x — вправо, y — вниз, метры. В 3D это x и z. Yaw 0 смотрит на «север» плана (−z).
export interface Vec2 { x: number; z: number }
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Slot { productId: number; box: Box; side: 1 | -1; tier: number; from: number; to: number }
export interface Rack {
  id: string; section: Section; style: 'gondola' | 'fridge' | 'cooler' | 'produce' | 'wood';
  x: number; z: number; len: number; depth: number; turned: boolean; slots: Slot[];
}
export interface Counter { x: number; z: number; len: number; width: number }
/** Украшение зала. Об него нельзя пройти насквозь, поэтому место считается вместе с планом. */
export interface DecorSpot extends Vec2 { kind: 'column' | 'pilaster' | 'jug' | 'basket' | 'bread' | 'gate' | 'treats' | 'tree' | 'snowman' | 'gifts'; yaw: number; i: number; fill?: number }
export interface Stand extends Vec2 { yaw: number; pitch?: number }
export interface Layout {
  width: number; height: number; racks: Rack[]; counters: Counter[]; scale: Vec2 | null; scaleStand: Vec2 | null;
  till: Stand | null; spawn: Stand; entrance: Section | null; solids: Box[]; decor: DecorSpot[];
  /** Где у входа стоят тележки и корзинки: точки, к которым подходят, и ряды для рисования. */
  carriers: { cart: Vec2; basket: Vec2; row: Vec2[]; stack: Vec2 } | null;
  /** Кофейный уголок у левой стены: середина стойки, где стоит покупатель, и коробки для взгляда на стаканы, машину и крышки. */
  coffee: { z: number; stand: Vec2; cups: Box; machine: Box; lids: Box } | null;
  access(productId: number, from: Vec2): Vec2 | null;
  path(from: Vec2, to: Vec2): Vec2[];
  zoneAt(p: Vec2): Section | null;
  blocked(x: number, z: number): boolean;
}

export const TIERS = 4;
export const TIER_Y = [0.16, 0.62, 1.08, 1.54];
export const TIER_H = 0.46;
export const RACK_H = 2.05;
/** Глубина улицы перед магазином, метры. Покупатель появляется на тротуаре и заходит в двери. */
export const OUTSIDE = 9;
/** Ширина проёма раздвижных дверей. */
export const DOOR_W = 2.4;
export const DEPTH = 1;
export const PLAYER_R = 0.3;
const CELL = 0.25;

/** Локальные координаты стеллажа → мировые. turned = повёрнут на 90°. */
export const toWorld = (r: { x: number; z: number; turned: boolean }, lx: number, lz: number): Vec2 =>
  r.turned ? { x: r.x + lz, z: r.z - lx } : { x: r.x + lx, z: r.z + lz };

function worldBox(r: Rack, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Box {
  const a = toWorld(r, x0, z0);
  const b = toWorld(r, x1, z1);
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0, y1 };
}

/** "A-2" → блок A, ярус 2. */
export function parseShelf(shelf?: string | null) {
  const m = /^\s*([A-Za-z]+)\s*-?\s*(\d+)\s*$/.exec(shelf ?? '');
  return m ? { block: m[1].toUpperCase(), tier: Number(m[2]) } : { block: 'A', tier: 99 };
}

function zoneRacks(s: Section, products: Product[]): Rack[] {
  const blocks = new Map<string, Product[]>();
  for (const p of products) {
    const { block } = parseShelf(p.shelf);
    blocks.set(block, [...(blocks.get(block) ?? []), p]);
  }
  const names = [...blocks.keys()].sort();
  if (!names.length) names.push('A');
  const turned = s.height > s.width;
  const long = Math.max(s.width, s.height) - 0.6;
  const short = Math.min(s.width, s.height);
  const cx = s.x + s.width / 2;
  const cz = s.y + s.height / 2;
  const parallel = names.length > 1 && short / names.length >= 2;

  return names.map((name, i) => {
    const list = (blocks.get(name) ?? []).sort((a, b) => parseShelf(a.shelf).tier - parseShelf(b.shelf).tier || a.id - b.id);
    const pos = { x: cx, z: cz, turned };
    const off = parallel ? toWorld(pos, 0, (i + 0.5) * (short / names.length) - short / 2) : toWorld(pos, (i + 0.5) * (long / names.length) - long / 2, 0);
    const style = list.length && list.every(isProduce) ? 'produce' : list.filter(isChilled).length * 2 > list.length ? 'cooler' : list.filter(isCold).length * 2 > list.length ? 'fridge' : /^(non|hunarmandlik)$/.test(s.slug) ? 'wood' : 'gondola';
    const rack: Rack = { id: `${s.id}-${name}`, section: s, style, ...off, turned, depth: Math.min(DEPTH, short - 0.4), len: parallel ? long : long / names.length, slots: [] };
    const half = rack.len / 2 - 0.06;
    const d = rack.depth / 2;
    const push = (p: Product, tier: number, from: number, to: number, y0: number, y1: number) => {
      for (const side of [1, -1] as const) {
        rack.slots.push({ productId: p.id, side, tier, from, to, box: worldBox(rack, from, to, side * 0.06, side * d, y0, y1) });
      }
    };
    if (style === 'produce') {
      const w = (2 * half) / list.length;
      list.forEach((p, k) => push(p, 0, -half + k * w, -half + (k + 1) * w, 0.5, 1.15));
    } else if (list.length) {
      const rows = new Map<number, Product[]>();
      const rest: Product[] = [];
      for (const p of list) {
        const t = parseShelf(p.shelf).tier;
        if (t >= 1 && t <= TIERS) rows.set(t, [...(rows.get(t) ?? []), p]);
        else rest.push(p);
      }
      for (const p of rest) {
        let t = 1;
        while (t < TIERS && rows.has(t)) t++;
        rows.set(t, [...(rows.get(t) ?? []), p]);
      }
      // Ярусы без своего товара заняты дополнительной выкладкой соседей снизу, чтобы не путать их с пустыми.
      const used = [...rows.keys()].sort();
      for (let t = 1; t <= TIERS; t++) {
        const row = rows.get(t) ?? rows.get(used[(t - 1) % used.length])!;
        const w = (2 * half) / row.length;
        row.forEach((p, k) => push(p, t - 1, -half + k * w, -half + (k + 1) * w, TIER_Y[t - 1], TIER_Y[t - 1] + TIER_H - 0.03));
      }
    }
    return rack;
  });
}

function placeDecor(w: number, h: number, racks: Rack[], solids: Box[], door: Section | null): DecorSpot[] {
  const out: DecorSpot[] = [];
  const add = (kind: DecorSpot['kind'], x: number, z: number, yaw = 0, fill?: number) => out.push({ kind, x, z, yaw, i: out.length, fill });
  const gap = (x: number, z: number) => Math.min(...solids.map((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))));
  const dx = door ? door.x + door.width / 2 : w / 2;
  // Пилястры по стенам и фасаду
  const along = (len: number) => { const n = Math.floor(len / 6.5); return Array.from({ length: n + 1 }, (_, i) => Math.min(len - 0.32, Math.max(0.32, (i * len) / n))); };
  for (const x of along(w)) add('pilaster', x, 0.12);
  for (const z of along(h).slice(1, -1)) { add('pilaster', 0.12, z, Math.PI / 2); add('pilaster', w - 0.12, z, -Math.PI / 2); }
  for (const x of [dx + 3.4, dx + 10.4, dx + 17, dx + 23.4, dx + 32.6]) if (x < w - 1) add('pilaster', x, h - 0.2, Math.PI);
  // Колонны в широких местах: вокруг остаётся проход
  const spots: { x: number; z: number; g: number }[] = [];
  for (let x = 4; x < w - 3; x += 0.5) for (let z = 4; z < h - 3.5; z += 0.5) { const g = gap(x, z); if (g > 1.05 && Math.hypot(x - dx, z - h) > 6) spots.push({ x, z, g }); }
  spots.sort((a, b) => b.g - a.g);
  const cols: Vec2[] = [];
  for (const s of spots) if (cols.length < 4 && cols.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 8)) { cols.push(s); add('column', s.x, s.z); }
  // Новый год: ёлки, снеговик и подарки там, где после них остаётся проход не уже метра
  const near = (x: number, z: number, r: number) => out.some((d) => d.kind !== 'pilaster' && Math.hypot(d.x - x, d.z - z) < r);
  const put = (kind: DecorSpot['kind'], r: number, tx: number, tz: number, keep = 1) => {
    let best: Vec2 | null = null; let bd = 4;
    for (let x = r + 0.3; x < w - r - 0.3; x += 0.25) for (let z = r + 0.3; z < h - r - 0.3; z += 0.25) {
      const d = Math.hypot(x - tx, z - tz);
      if (d < bd && gap(x, z) > r + keep && !near(x, z, r + 0.9) && Math.hypot(x - dx, z - h) > 3.4) { bd = d; best = { x, z }; }
    }
    if (best) add(kind, best.x, best.z);
    return best;
  };
  for (const [tx, tz] of [[dx - 5.5, h - 2], [dx + 7, h - 2.2], [w - 2, h - 3], [2.2, 3], [w / 2, h / 2]]) {
    const t = put('tree', 0.72, tx, tz);
    if (t) for (const [ox, oz] of [[0.95, 0.4], [-0.9, 0.5]]) put('gifts', 0.38, t.x + ox, t.z + oz, 0.95);
  }
  const sm = put('snowman', 0.42, dx + 3.4, h - 1.7);
  if (sm) put('gifts', 0.38, sm.x - 0.9, sm.z + 0.1, 0.95);
  // Перед главным прилавком — ряд корзин: сухофрукты слева, хлеб справа, по краям кувшины
  const main = racks.filter((q) => q.style === 'produce' && !q.turned).sort((a, b) => b.z - a.z)[0];
  if (main) {
    const z = main.z + main.depth / 2 + 0.3;
    const row: [number, DecorSpot['kind'], number?][] = [[-0.47, 'jug'], [-0.39, 'basket', 1], [-0.31, 'basket', 0], [-0.23, 'basket', 2], [0.2, 'jug'], [0.29, 'bread'], [0.37, 'bread'], [0.45, 'basket', 3]];
    for (const [t, kind, fill] of row) add(kind, main.x + t * main.len, z, 0, fill);
  }
  // Кувшины и корзины у торцов остальных прилавков
  for (const r of racks.filter((q) => q.style === 'produce' && q !== main)) for (const e of [-1, 1]) for (const [k, kind] of [[-0.26, 'basket'], [0.26, 'jug']] as const) {
    const p = toWorld(r, e * (r.len / 2 + 0.3), k);
    if (p.x > 0.5 && p.x < w - 0.5 && solids.every((b) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1)) > 0.04)) add(kind, p.x, p.z);
  }
  for (const [x, kind] of [[dx + 2.35, 'bread'], [dx + 2.9, 'bread'], [dx + 4.1, 'jug'], [dx - 2.4, 'bread']] as const) if (x > 0.4 && x < w - 0.5) add(kind, x, h - 0.45);
  for (const q of [-1.35, 1.35]) if (dx + q > 0.2) add('gate', dx + q, h - 1.1);
  return out;
}

export function buildLayout(map: StoreMap, products: Product[]): Layout {
  const { width, height, sections } = map;
  const racks = sections.filter((s) => s.type === 'zone').flatMap((s) => zoneRacks(s, products.filter((p) => p.sectionId === s.id)));
  const solids: Box[] = racks.map((r) => worldBox(r, -r.len / 2, r.len / 2, -r.depth / 2, r.depth / 2, 0, r.style === 'produce' ? 1 : RACK_H));

  const counters: Counter[] = [];
  for (const s of sections.filter((q) => q.type === 'checkout')) {
    const n = Math.max(1, Math.floor(s.width / 3));
    for (let i = 0; i < n; i++) counters.push({ x: s.x + (i + 0.5) * (s.width / n), z: s.y + s.height / 2, len: Math.max(1.8, s.height), width: 0.8 });
  }
  const sweets: Vec2 | null = counters.length ? { x: counters[0].x - 0.1, z: counters[0].z + counters[0].len / 2 + 0.32 } : null;
  for (const c of counters) solids.push({ x0: c.x - c.width / 2, x1: c.x + c.width / 2, y0: 0, y1: 1, z0: c.z - c.len / 2, z1: c.z + c.len / 2 });

  const ss = sections.find((s) => s.type === 'scale');
  const scale = ss ? { x: ss.x + ss.width / 2, z: ss.y + ss.height / 2 } : null;
  if (scale) solids.push({ x0: scale.x - 0.35, x1: scale.x + 0.35, y0: 0, y1: 1.5, z0: scale.z - 0.35, z1: scale.z + 0.35 });

  // Тележки и корзинки: у левой стены сразу за дверью, ручками ко входу
  let carriers: Layout['carriers'] = null;
  const hasDoor = sections.some((s) => s.type === 'entrance');
  if (hasDoor) {
    const cx = 0.48;
    const row = Array.from({ length: 6 }, (_, i) => ({ x: cx, z: height - 1.75 - i * 0.2 }));
    const stack = { x: cx, z: height - 4.45 };
    solids.push({ x0: 0.1, x1: 0.84, y0: 0, y1: 1.2, z0: height - 1.75 - 5 * 0.2 - 0.82, z1: height - 1.6 });
    solids.push({ x0: 0.18, x1: 0.78, y0: 0, y1: 0.9, z0: stack.z - 0.24, z1: stack.z + 0.24 });
    // Точки, где стоит покупатель: рядом с ограждением, а не внутри
    carriers = { cart: { x: 1.3, z: height - 2.1 }, basket: { x: 1.3, z: stack.z }, row, stack };
  }
  // Кофейный уголок: стойка 1,6 м вдоль левой стены за тележками; ищем свободный отрезок, перед ним нужен проход
  let coffee: Layout['coffee'] = null;
  if (hasDoor) {
    const hitsAny = (b: Box) => solids.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.z0 < q.z1 && b.z1 > q.z0);
    for (let z = height - 5.9; z > 2; z -= 0.25) {
      const counter = { x0: 0.05, x1: 0.75, y0: 0, y1: 1.6, z0: z - 0.8, z1: z + 0.8 };
      if (hitsAny({ ...counter, x0: 0, z0: counter.z0 - 0.1, z1: counter.z1 + 0.1 }) || hitsAny({ x0: 0.75, x1: 1.8, y0: 0, y1: 1, z0: z - 0.5, z1: z + 0.5 })) continue;
      solids.push(counter);
      const box = (x0: number, x1: number, y0: number, y1: number, dz: number, h: number): Box => ({ x0, x1, y0, y1, z0: z + dz - h, z1: z + dz + h });
      coffee = { z, stand: { x: 1.35, z }, cups: box(0.25, 0.62, 0.9, 1.28, 0.55, 0.13), machine: box(0.12, 0.66, 0.9, 1.62, 0, 0.25), lids: box(0.25, 0.65, 0.9, 1.3, -0.55, 0.15) };
      break;
    }
  }
  const decor = placeDecor(width, height, racks, solids, sections.find((s) => s.type === 'entrance') ?? null);
  if (sweets) decor.push({ kind: 'treats', ...sweets, yaw: 0, i: decor.length });
  for (const d of decor) {
    const side = d.kind === 'pilaster' && Math.abs(Math.sin(d.yaw)) > 0.5;
    const [a, b] = d.kind === 'pilaster' ? (side ? [0.12, 0.3] : [0.3, 0.12]) : d.kind === 'tree' ? [0.72, 0.72] : d.kind === 'snowman' ? [0.42, 0.42] : d.kind === 'gifts' ? [0.38, 0.38] : d.kind === 'column' ? [0.23, 0.23] : d.kind === 'gate' ? [0.06, 0.3] : d.kind === 'treats' ? [0.42, 0.22] : [0.2, 0.2];
    solids.push({ x0: d.x - a, x1: d.x + a, y0: 0, y1: d.kind === 'pilaster' || d.kind === 'column' || d.kind === 'tree' ? 3.5 : d.kind === 'gate' || d.kind === 'treats' ? 1.5 : 0.5, z0: d.z - b, z1: d.z + b });
  }

  const doorX = entranceX(sections, width);
  const street = outdoorSolids(doorX, height);
  const blocked = (x: number, z: number) =>
    x < PLAYER_R || z < PLAYER_R || x > width - PLAYER_R || z > height + OUTSIDE - PLAYER_R ||
    // фасад: пройти можно только в проём дверей, на улице — только перед магазином
    (z > height - 0.2 - PLAYER_R && z < height + 0.25 + PLAYER_R && Math.abs(x - doorX) > DOOR_W / 2 - PLAYER_R) ||
    (z > height && x > doorX + 7) ||
    street.some((b) => x > b.x0 - PLAYER_R && x < b.x1 + PLAYER_R && z > b.z0 - PLAYER_R && z < b.z1 + PLAYER_R) ||
    solids.some((b) => x > b.x0 - PLAYER_R && x < b.x1 + PLAYER_R && z > b.z0 - PLAYER_R && z < b.z1 + PLAYER_R);

  const cols = Math.ceil(width / CELL);
  const rowsN = Math.ceil((height + OUTSIDE) / CELL);
  const grid = new Uint8Array(cols * rowsN);
  for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) grid[j * cols + i] = blocked((i + 0.5) * CELL, (j + 0.5) * CELL) ? 1 : 0;

  const nearestFree = (p: Vec2): number => {
    const ci = Math.min(cols - 1, Math.max(0, Math.floor(p.x / CELL)));
    const cj = Math.min(rowsN - 1, Math.max(0, Math.floor(p.z / CELL)));
    let best = -1;
    let bd = Infinity;
    for (let r = 0; r < 24 && best < 0; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rowsN || grid[j * cols + i]) continue;
        const d = (i - ci) ** 2 + (j - cj) ** 2;
        if (d < bd) { bd = d; best = j * cols + i; }
      }
    }
    return best;
  };
  const point = (c: number): Vec2 => ({ x: ((c % cols) + 0.5) * CELL, z: (Math.floor(c / cols) + 0.5) * CELL });
  const clear = (a: Vec2, b: Vec2) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12);
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      if (grid[Math.floor(z / CELL) * cols + Math.floor(x / CELL)]) return false;
    }
    return true;
  };

  /** A* по сетке 25 см, затем выпрямление углов. */
  const path = (from: Vec2, to: Vec2): Vec2[] => {
    const start = nearestFree(from);
    const goal = nearestFree(to);
    if (start < 0 || goal < 0) return [];
    const g = new Float32Array(cols * rowsN).fill(Infinity);
    const prev = new Int32Array(cols * rowsN).fill(-1);
    const gp = point(goal);
    const h = (c: number) => { const p = point(c); return Math.hypot(p.x - gp.x, p.z - gp.z) / CELL; };
    const heap: [number, number][] = [[h(start), start]];
    const up = (item: [number, number]) => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let m = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top[1];
    };
    g[start] = 0;
    const done = new Uint8Array(cols * rowsN);
    while (heap.length) {
      const c = pop();
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const ci = c % cols;
      const cj = Math.floor(c / cols);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di;
        const j = cj + dj;
        if ((!di && !dj) || i < 0 || j < 0 || i >= cols || j >= rowsN) continue;
        const n = j * cols + i;
        if (grid[n] || (di && dj && (grid[cj * cols + i] || grid[j * cols + ci]))) continue;
        const cost = g[c] + (di && dj ? Math.SQRT2 : 1);
        if (cost < g[n]) { g[n] = cost; prev[n] = c; up([cost + h(n), n]); }
      }
    }
    if (start !== goal && prev[goal] < 0) return [];
    const cells: Vec2[] = [];
    for (let c = goal; c >= 0; c = prev[c]) cells.push(point(c));
    cells.reverse();
    const out = [cells[0]];
    for (let i = 0; i < cells.length - 1;) {
      let j = cells.length - 1;
      while (j > i + 1 && !clear(cells[i], cells[j])) j--;
      out.push(cells[j]);
      i = j;
    }
    return out;
  };

  const access = (productId: number, from: Vec2): Vec2 | null => {
    let best: Vec2 | null = null;
    let bd = Infinity;
    for (const r of racks) for (const s of r.slots) {
      if (s.productId !== productId) continue;
      const p = toWorld(r, (s.from + s.to) / 2, s.side * (r.depth / 2 + 0.65));
      const d = Math.hypot(p.x - from.x, p.z - from.z);
      if (!blocked(p.x, p.z) && d < bd) { bd = d; best = p; }
    }
    return best;
  };

  const c0 = counters[0];
  const till = c0 ? { x: c0.x - 1.15, z: c0.z + 0.75, yaw: -1.12, pitch: -0.2 } : null;
  const entrance = sections.find((s) => s.type === 'entrance') ?? null;
  const middle = { x: width / 2, z: height / 2 };
  // Место у входа у каждого своё, чтобы двое вошедших не оказались друг в друге.
  const anywhere = () => (entrance ? { x: entrance.x + entrance.width * (0.35 + Math.random() * 0.5), z: entrance.y + 0.2 + Math.random() } : { x: middle.x, z: height - 1 });
  // Начинаем на улице, лицом к дверям; каждый чуть в стороне, чтобы двое не оказались друг в друге
  let sp = { x: doorX - 1.4 + (Math.random() - 0.5) * 0.4, z: height + 7.6 + Math.random() * 0.3 };
  for (let i = 0; i < 40 && blocked(sp.x, sp.z); i++) sp = anywhere();

  return {
    width, height, racks, counters, scale, entrance, solids, decor, carriers, coffee, till, access, path, blocked,
    scaleStand: scale ? { x: scale.x, z: scale.z + 1 } : null,
    spawn: { ...sp, yaw: sp.z > height ? -0.1 : Math.atan2(-(middle.x - 3 - sp.x), -(middle.z - sp.z)), pitch: sp.z > height ? 0.14 : 0 },
    zoneAt(p) {
      let best: Section | null = null;
      let bd = 1.2;
      for (const s of sections) {
        const d = Math.hypot(Math.max(s.x - p.x, 0, p.x - s.x - s.width), Math.max(s.y - p.z, 0, p.z - s.y - s.height));
        if (d < bd) { bd = d; best = s; }
      }
      return best;
    },
  };
}

/** Середина входа по оси x. */
export function entranceX(sections: Section[], width: number) {
  const e = sections.find((s) => s.type === 'entrance');
  return e ? e.x + e.width / 2 : width / 2;
}
/** Препятствия на улице: кадки с ёлками и опоры арки из шаров. */
export function outdoorSolids(doorX: number, height: number): Box[] {
  const box = (x: number, z: number, a: number, b: number): Box => ({ x0: x - a, x1: x + a, y0: 0, y1: 2.5, z0: z - b, z1: z + b });
  return [box(doorX - 2.95, height + 0.75, 0.42, 0.42), box(doorX + 3.15, height + 0.75, 0.42, 0.42), box(doorX - 2.05, height + 0.35, 0.3, 0.3), box(doorX + 2.25, height + 0.35, 0.3, 0.3)];
}

/** Расстояние по лучу до коробки или Infinity. */
export function rayBox(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, b: Box): number {
  let t0 = 0;
  let t1 = Infinity;
  for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
    if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return Infinity; continue; }
    const a = (lo - p) / v;
    const c = (hi - p) / v;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 <= t1 ? t0 : Infinity;
}
