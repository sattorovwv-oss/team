import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { player, useStore } from '../store';
import { camMode } from './cam';
import { GRIP, handMaterial } from './grip';
import { heroArm } from './People';
import { basket, type Piece, pieceGone, view } from './stock';
import { rand, visualOf } from './visuals';

const CELL = 0.02;
const FLIGHT = 0.8;
/**
 * Внутренность ёмкости в её координатах: ширина и глубина в клетках, полуширина, дно и борт в зависимости
 * от глубины t (0 — ближний край, 1 — дальний). full — размер товара, пока всё помещается; over — высота дуги полёта.
 */
export interface Hold { nx: number; nz: number; half(t: number): number; floor(t: number): number; rim(t: number): number; full: number; over: number }
/** Тележка: сужается и поднимается к дальнему краю. */
export const CART: Hold = { nx: 22, nz: 37, half: (t) => (0.27 - 0.07 * t) * 0.82 - 0.008, floor: (t) => 0.508 + 0.1 * t, rim: (t) => 0.97 - 0.07 * t, full: 0.8, over: 1.06 };
/** Ручная корзинка: прямоугольная, 40 × 28 см, глубина 22 см. Товар в ней чуть мельче, чтобы влезало. */
export const HAND: Hold = { nx: 20, nz: 14, half: () => 0.19, floor: () => 0.015, rim: () => 0.23, full: 0.55, over: 0.36 };

const turn = (x: number, y: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, 'YXZ'));
/** Как можно положить: стоя, стоя боком, лёжа, лёжа боком. dims — какая сторона коробки куда смотрит. */
const POSES: { q: THREE.Quaternion; dims: [0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2] }[] = [
  { q: turn(0, 0), dims: [0, 1, 2] }, { q: turn(0, Math.PI / 2), dims: [2, 1, 0] },
  { q: turn(-Math.PI / 2, 0), dims: [0, 2, 1] }, { q: turn(-Math.PI / 2, Math.PI / 2), dims: [1, 2, 0] },
];

interface Pose { p: THREE.Vector3; q: THREE.Quaternion; s: number }
const pose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 });
const copyPose = (to: Pose, from: Pose) => { to.p.copy(from.p); to.q.copy(from.q); to.s = from.s; return to; };

interface Body {
  piece: Piece; mesh: THREE.Mesh; mid: THREE.Vector3; dims: THREE.Vector3; ball: boolean; pos: THREE.Vector3; q: THREE.Quaternion; fits: boolean; t: number; start: Pose | null; fall: number;
  /** Рука: штука ждёт её, лежит в ладони или уже падает из неё на место. */
  hand: 'wait' | 'held' | 'toss' | null; toss: { from: Pose; t: number; dur: number } | null;
  /** Полтолщины штуки: на таком расстоянии от неё ладонь. */
  r: number;
}

/** Карта высот: каждая новая вещь ложится на самое низкое свободное место, поэтому вещи не проходят друг сквозь друга. */
class Packer {
  readonly s: Hold;
  h: Float32Array;
  scale: number;
  constructor(s: Hold) { this.s = s; this.h = new Float32Array(s.nx * s.nz); this.scale = s.full; }
  reset(scale: number) {
    const { nx: NX, nz: NZ } = this.s;
    this.scale = scale;
    for (let z = 0; z < NZ; z++) this.h.fill(this.s.floor((z + 1) / NZ), z * NX, (z + 1) * NX);
  }
  put(b: Body): boolean {
    const { nx: NX, nz: NZ, half, rim } = this.s;
    const depthOf = (z: number) => z / NZ;
    const size = [b.dims.x, b.dims.y, b.dims.z].map((x) => x * this.scale);
    let best = { score: Infinity, x: 0, z: 0, nx: 0, nz: 0, base: 0, tall: 0, pose: 0 };
    for (let k = 0; k < (b.ball ? 2 : 4); k++) {
      const [w, tall, d] = POSES[k].dims.map((i) => size[i]);
      const nx = Math.max(1, Math.ceil(w / CELL - 0.05));
      const nz = Math.max(1, Math.ceil(d / CELL - 0.05));
      for (let z = 0; z + nz <= NZ; z++) {
        const edge = half(depthOf(z + nz));
        for (let x = 0; x + nx <= NX; x++) {
          if ((x - NX / 2) * CELL < -edge || (x + nx - NX / 2) * CELL > edge) continue;
          let base = 0;
          let sum = 0;
          for (let j = z; j < z + nz; j++) for (let i = x; i < x + nx; i++) { const y = this.h[j * NX + i]; sum += y; if (y > base) base = y; }
          if (base + tall > rim(depthOf(z + nz)) + 0.05) continue;
          const score = base + tall + (base - sum / (nx * nz)) * 0.5 + z * 0.0004;
          if (score < best.score) best = { score, x, z, nx, nz, base, tall, pose: k };
        }
      }
    }
    if (best.score === Infinity) return false;
    for (let j = best.z; j < best.z + best.nz; j++) this.h.fill(best.base + best.tall, j * NX + best.x, j * NX + best.x + best.nx);
    b.q.copy(POSES[best.pose].q);
    if (b.ball) b.q.multiply(turn((rand(b.piece.uid) - 0.5) * 0.5, (rand(b.piece.uid + 3) - 0.5) * 0.5));
    b.pos.set((best.x + best.nx / 2 - NX / 2) * CELL, best.base + best.tall / 2, -(best.z + best.nz / 2) * CELL)
      .sub(new THREE.Vector3().copy(b.mid).multiplyScalar(this.scale).applyQuaternion(b.q));
    return true;
  }
  /** Раскладывает всё заново. Если не помещается, товар становится немного меньше. */
  all(list: Body[], from = this.s.full) {
    for (let scale = from; ; scale *= 0.92) {
      this.reset(scale);
      let ok = true;
      for (const b of list) { b.fits = this.put(b); if (!b.fits) { ok = false; if (scale > 0.3) break; } }
      if (ok || scale <= 0.3) return;
    }
  }
}

const ease = (t: number) => t * t * (3 - 2 * t);
const inv = new THREE.Matrix4();
const tmp = new THREE.Vector3();

// Рука покупателя: тянется к товару, берёт его в ладонь и кладёт в тележку. Обратно на полку — так же.
const REACH_T = 0.3; // дотянуться до товара, с
const GRIP_T = 0.08; // сжать пальцы
const HOP_T = 0.2; // товар дальше руки: сам прыгает в ладонь
const CARRY_T = 0.42; // донести
const BACK_T = 0.3; // вернуть руку
const ARM_MAX = 1.6; // дальше от плеча рука не тянется, м
const NEAR = 3.2; // рукой берём то, что не дальше этого от глаз, м
const SIDE = -1.1; // у полки ладонь повёрнута к товару сбоку
const DOWN = -0.2; // над корзиной ладонь почти вниз
const WRIST = GRIP.wrist.clone().sub(GRIP.palm);
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, 1);
const STILL = new THREE.Quaternion();

/** Рука занята товаром: её кисть на ручке тележки не рисуем. */
export const grab = { busy: false };
/** Кадр корзины. Его вызывает тележка, когда уже встала на место. */
export type Tick = (camera: THREE.Camera, dt: number) => void;
type Phase = 'idle' | 'reach' | 'grip' | 'carry' | 'back';

// Всё ниже — в координатах тележки
const m4 = new THREE.Matrix4();
const sc = new THREE.Vector3();
const qr = new THREE.Quaternion();
const gq = new THREE.Quaternion();
const cam = { p: new THREE.Vector3(), q: new THREE.Quaternion(), r: new THREE.Vector3(), u: new THREE.Vector3(), f: new THREE.Vector3() };
const shoulder = new THREE.Vector3();
const pivot = new THREE.Vector3(); // откуда растёт рукав
const rest = pose(); // где рука, когда свободна
const P = pose();
const T = pose();
const c = new THREE.Vector3();
const c2 = new THREE.Vector3();
const off = new THREE.Vector3();

/** Поза в координатах тележки по матрице в мире. */
function local(m: THREE.Matrix4, out: Pose) { m4.multiplyMatrices(inv, m).decompose(out.p, out.q, sc); out.s = sc.x; return out; }
const meshPose = (b: Body, out: Pose) => { out.p.copy(b.mesh.position); out.q.copy(b.mesh.quaternion); out.s = b.mesh.scale.x; return out; };
const centerOf = (b: Body, at: Pose, out: THREE.Vector3) => out.copy(b.mid).multiplyScalar(at.s).applyQuaternion(at.q).add(at.p);
/** Ставит штуку так, чтобы её центр был в center. */
function put(b: Body, center: THREE.Vector3, q: THREE.Quaternion, s: number) {
  b.mesh.quaternion.copy(q);
  b.mesh.scale.setScalar(s);
  b.mesh.position.copy(b.mid).multiplyScalar(-s).applyQuaternion(q).add(center);
}
/** Где центр штуки относительно ладони: со стороны ладони и чуть к пальцам. */
const palmOff = (r: number, q: THREE.Quaternion) => off.set(0, -(0.03 + r), -0.02).applyQuaternion(q);
/** Ладонь, которая держит штуку с центром center; кисть смотрит вдоль руки от плеча. false — не дотянуться: рука вытянута до предела. */
function handFor(center: THREE.Vector3, roll: number, r: number, out: Pose): boolean {
  m4.lookAt(ZERO, tmp.copy(center).sub(pivot), UP);
  out.q.setFromRotationMatrix(m4).multiply(qr.setFromAxisAngle(AXIS, roll));
  out.p.copy(center).sub(palmOff(r, out.q));
  tmp.copy(out.p).sub(pivot);
  if (tmp.length() <= ARM_MAX) return true;
  out.p.copy(pivot).addScaledVector(tmp.normalize(), ARM_MAX);
  return false;
}
/** Высота на пути руки: поднимается до top и опускается к y1. */
const arc = (y0: number, top: number, y1: number, e: number) => (1 - e) ** 2 * y0 + 2 * e * (1 - e) * (2 * top - (y0 + y1) / 2) + e * e * y1;

/** Товар в тележке: каждая штука отдельно. Рука берёт её с полки и кладёт в тележку, а при возврате кладёт обратно. */
export function Basket({ trolley, hold = CART, tick }: { trolley: RefObject<THREE.Group | null>; hold?: Hold; tick?: RefObject<Tick | null> }) {
  const root = useRef<THREE.Group>(null);
  const limb = useRef<THREE.Group>(null);
  const sleeve = useRef<THREE.Mesh>(null);
  const palm = useRef<THREE.Mesh>(null);
  const packer = useMemo(() => new Packer(hold), [hold]);
  const FULL = hold.full;
  // Рукой берёт только своя тележка; её кадр вызывает Trolley. Другие ёмкости (корзинка, тележка на полу) — сами по себе.
  const armed = !!tick;
  const own = useRef<Tick | null>(null);
  const frame = tick ?? own;
  const bodies = useRef<Body[]>([]);
  const version = useRef(-1);
  const hero = useStore((s) => s.hero);
  const look = useMemo(() => heroArm(hero), [hero]);
  useEffect(() => () => { look.sleeve.dispose(); look.hand.dispose(); }, [look]);
  const arm = useMemo(() => ({ phase: 'idle' as Phase, job: null as Body | null, t: 0, ok: true, from: pose(), at: pose(), item: pose(), w: 0, hold: 1, queue: [] as Body[] }), []);

  // Меши общие по форме и материалу: освобождать нечего, только убрать из сцены.
  useEffect(() => () => {
    bodies.current.forEach((b) => b.mesh.removeFromParent());
    bodies.current = []; version.current = -1;
    Object.assign(arm, { phase: 'idle', job: null, queue: [] });
    if (armed) grab.busy = false;
  }, [arm, armed]);

  const make = (piece: Piece): Body | null => {
    const s = useStore.getState();
    const p = s.products.get(piece.productId) ?? s.cart?.items.find((l) => l.productId === piece.productId)?.product;
    if (!p) return null;
    const v = visualOf(p);
    const mesh = new THREE.Mesh(v.geometry, v.material);
    if (!v.geometry.boundingBox) v.geometry.computeBoundingBox();
    const box = v.geometry.boundingBox!;
    const ball = v.kind === 'produce';
    const dims = box.getSize(new THREE.Vector3());
    root.current!.add(mesh);
    mesh.visible = false;
    return { piece, mesh, mid: box.getCenter(new THREE.Vector3()), dims, ball, pos: new THREE.Vector3(), q: new THREE.Quaternion(), fits: true, t: piece.instant ? FLIGHT : 0, start: null, fall: 0, hand: null, toss: null, r: (dims.x + dims.z) / 4 };
  };

  /** Рукой — когда тележку везём сами и товар рядом; иначе штука летит сама, как раньше. */
  const handy = (at: THREE.Matrix4 | null | undefined) => {
    const s = useStore.getState();
    return armed && !!at && s.trolley && camMode.now === 'eyes' && s.panel?.kind !== 'checkout' && tmp.setFromMatrixPosition(at).distanceTo(view.eye) < NEAR;
  };

  const update = () => {
    const known = new Set(bodies.current.map((b) => b.piece));
    const fresh = basket.pieces.filter((p) => !known.has(p)).map(make).filter((b) => !!b);
    const before = bodies.current.filter((b) => !b.piece.leaving);
    const left = bodies.current.some((b) => b.piece.leaving && b.fall === 0);
    bodies.current.push(...fresh);
    if (left) packer.all(bodies.current.filter((b) => !b.piece.leaving), Math.min(FULL, packer.scale / 0.92));
    else {
      if (!before.length) packer.reset(FULL);
      for (const b of fresh) if (!(b.fits = packer.put(b))) { packer.all(bodies.current.filter((x) => !x.piece.leaving), packer.scale); break; }
    }
    for (const b of fresh) if (b.fits && !b.piece.instant && handy(b.piece.from)) { b.hand = 'wait'; arm.queue.push(b); }
    for (const b of bodies.current) {
      if (!b.piece.leaving || b.fall !== 0) continue;
      const was = b.hand;
      // Рука эту штуку больше не несёт
      const i = arm.queue.indexOf(b);
      if (i >= 0) arm.queue.splice(i, 1);
      if (arm.job === b) { arm.job = null; arm.phase = 'back'; arm.t = 0; copyPose(arm.from, arm.at); }
      b.fall = 1; b.t = 0; b.start = null; b.hand = null; b.toss = null;
      // Ещё не сняли с полки — там и остаётся
      if (was === 'wait') b.t = FLIGHT;
      else if (!was && b.piece.leaving === 'shelf' && b.fits && handy(b.piece.home?.at)) { b.hand = 'wait'; arm.queue.push(b); }
    }
  };

  /** Камера, плечо и место свободной руки — в координатах тележки. */
  const aim = (camera: THREE.Camera, g: THREE.Group, dt: number) => {
    cam.p.copy(camera.position).applyMatrix4(inv);
    cam.q.copy(g.getWorldQuaternion(gq).invert()).multiply(camera.quaternion);
    cam.r.set(1, 0, 0).applyQuaternion(cam.q);
    cam.u.set(0, 1, 0).applyQuaternion(cam.q);
    cam.f.set(0, 0, -1).applyQuaternion(cam.q);
    // Держим тележку — рука возвращается на ручку; тележка в стороне — опускается за край экрана
    const held = useStore.getState().trolley && Math.abs(player.swing) < 0.12 ? 1 : 0;
    arm.hold = arm.phase === 'idle' ? held : arm.hold + (held - arm.hold) * (1 - Math.exp(-dt * 10));
    rest.p.copy(cam.p).addScaledVector(cam.r, 0.3).addScaledVector(cam.u, -0.62).addScaledVector(cam.f, 0.18).lerp(GRIP.palm, arm.hold);
    rest.q.copy(cam.q).slerp(STILL, arm.hold);
    shoulder.copy(cam.p).addScaledVector(cam.r, 0.28).addScaledVector(cam.u, -0.42).addScaledVector(cam.f, 0.08);
    pivot.copy(shoulder).lerp(GRIP.top, arm.hold * (1 - arm.w));
  };

  const moveArm = (dt: number) => {
    const a = arm;
    if (a.phase === 'idle') { copyPose(a.at, rest); a.w = 0; }
    if ((a.phase === 'idle' || a.phase === 'back') && a.queue.length) {
      const b = a.queue.shift()!;
      a.job = b; a.phase = 'reach'; a.t = 0;
      copyPose(a.from, a.at);
      if (b.piece.leaving) meshPose(b, a.item);
    }
    if (a.phase === 'idle') return;
    // Несколько штук подряд — рука двигается быстрее
    a.t += dt * Math.min(2.5, 1 + 0.5 * a.queue.length);
    const b = a.job;
    if (a.phase === 'back' || !b) {
      const e = ease(Math.min(1, a.t / BACK_T));
      a.at.p.lerpVectors(a.from.p, rest.p, e);
      a.at.q.slerpQuaternions(a.from.q, rest.q, e);
      a.w = Math.min(a.w, 1 - e);
      if (e >= 1) { a.phase = 'idle'; a.job = null; }
      return;
    }
    const back = !!b.piece.leaving; // возвращаем на полку
    if (a.phase === 'reach' || a.phase === 'grip') {
      if (!back) local(b.piece.from!, a.item); // тележка могла сдвинуться: полка в её координатах тоже
      a.ok = handFor(centerOf(b, a.item, c), back ? DOWN : SIDE, b.r * a.item.s, T);
    }
    if (a.phase === 'reach') {
      const e = ease(Math.min(1, a.t / REACH_T));
      a.at.p.lerpVectors(a.from.p, T.p, e);
      a.at.p.y += Math.sin(Math.PI * e) * 0.04;
      a.at.q.slerpQuaternions(a.from.q, T.q, e);
      a.w = Math.max(a.w, e);
      if (e >= 1) { a.phase = 'grip'; a.t = 0; b.hand = 'held'; }
      return;
    }
    if (a.phase === 'grip') {
      // Пальцы сжимаются. Товар дальше руки — сам прыгает в ладонь
      copyPose(a.at, T);
      const e = ease(Math.min(1, a.t / (a.ok ? GRIP_T : HOP_T)));
      c2.copy(T.p).add(palmOff(b.r * a.item.s, T.q));
      c.lerp(c2, e);
      if (!a.ok) c.y += Math.sin(Math.PI * e) * 0.08;
      put(b, c, a.item.q, a.item.s);
      if (e >= 1) { a.phase = 'carry'; a.t = 0; copyPose(a.from, a.at); }
      return;
    }
    // Несём: над корзиной, или обратно на полку
    if (back) local(b.piece.home!.at, P);
    else { P.p.set(b.pos.x, Math.max(hold.over, b.pos.y + 0.12), b.pos.z); P.q.copy(b.q); P.s = packer.scale; }
    const ok = handFor(centerOf(b, P, c), back ? SIDE : DOWN, b.r * P.s, T);
    const e = ease(Math.min(1, a.t / CARRY_T));
    const s = THREE.MathUtils.lerp(a.item.s, P.s, e);
    a.at.p.lerpVectors(a.from.p, T.p, e);
    a.at.p.y = arc(a.from.p.y, Math.max(a.from.p.y, T.p.y, 1.1 + b.r * s) + 0.05, T.p.y, e);
    a.at.q.slerpQuaternions(a.from.q, T.q, e);
    put(b, c.copy(a.at.p).add(palmOff(b.r * s, a.at.q)), qr.slerpQuaternions(a.item.q, P.q, e), s);
    if (e < 1) return;
    // Пальцы разжались: штука падает на своё место, а если рука не дотянулась — долетает сама
    b.hand = 'toss';
    b.toss = { from: meshPose(b, pose()), t: 0, dur: ok ? (back ? 0 : 0.22) : 0.35 };
    a.job = null; a.phase = 'back'; a.t = 0;
    copyPose(a.from, a.at);
  };

  /** Рукав от запястья до плеча, кисть — где рука. */
  const drawArm = () => {
    const hand = palm.current!;
    const cuff = sleeve.current!;
    hand.position.copy(arm.at.p);
    hand.quaternion.copy(arm.at.q);
    c.copy(WRIST).applyQuaternion(arm.at.q).add(arm.at.p);
    tmp.copy(pivot).sub(c);
    const len = Math.max(0.05, tmp.length());
    cuff.position.copy(c);
    cuff.quaternion.setFromUnitVectors(UP, tmp.divideScalar(len));
    cuff.scale.set(1, len, 1);
  };

  useEffect(() => {
    frame.current = (camera, step) => {
      view.eye.copy(camera.position);
      camera.getWorldDirection(view.dir);
      const g = root.current;
      if (!g) return;
      const dt = Math.min(step, 0.05);
      if (version.current !== basket.version) { version.current = basket.version; update(); }
      if (!bodies.current.length && arm.phase === 'idle') { limb.current!.visible = false; if (armed) grab.busy = false; return; }
      trolley.current?.updateWorldMatrix(true, true);
      inv.copy(g.matrixWorld).invert();
      if (arm.phase !== 'idle' || arm.queue.length) { aim(camera, g, dt); moveArm(dt); drawArm(); }
      limb.current!.visible = arm.phase !== 'idle';
      if (armed) grab.busy = limb.current!.visible;
      const k = 1 - Math.exp(-dt * 11);
      const s = packer.scale;
      const gone: Body[] = [];
      for (const b of bodies.current) {
        const { mesh, piece } = b;
        mesh.visible = b.fits || !!piece.leaving;
        if (b.hand === 'held') continue; // в ладони: её ведёт рука
        if (b.hand === 'wait') {
          // Ждёт руку на полке (или в корзине, если её возвращают)
          if (!piece.leaving) { local(piece.from!, P); mesh.position.copy(P.p); mesh.quaternion.copy(P.q); mesh.scale.setScalar(P.s); }
          continue;
        }
        if (b.hand === 'toss') {
          const fly = b.toss!;
          fly.t += dt;
          const e = fly.dur > 0 ? Math.min(1, fly.t / fly.dur) : 1;
          if (piece.leaving) local(piece.home!.at, P);
          else { P.p.copy(b.pos); P.q.copy(b.q); P.s = s; }
          const { p, q, s: s0 } = fly.from;
          const lift = piece.leaving ? 0.06 : Math.max(0, 1.04 - Math.max(p.y, P.p.y));
          mesh.position.set(THREE.MathUtils.lerp(p.x, P.p.x, e), p.y + (P.p.y - p.y) * e * e + 4 * lift * e * (1 - e), THREE.MathUtils.lerp(p.z, P.p.z, e));
          mesh.quaternion.slerpQuaternions(q, P.q, e);
          mesh.scale.setScalar(THREE.MathUtils.lerp(s0, P.s, e));
          if (e >= 1) { if (piece.leaving) gone.push(b); else { b.hand = null; b.toss = null; b.t = FLIGHT; } }
          continue;
        }
        if (piece.leaving) {
          b.t += dt;
          const t = Math.min(1, b.t / (piece.leaving === 'paid' ? 0.35 : FLIGHT));
          b.start ??= { p: mesh.position.clone(), q: mesh.quaternion.clone(), s: mesh.scale.x };
          const home = piece.leaving === 'shelf' ? piece.home : null;
          if (home && tmp.setFromMatrixPosition(home.at).distanceTo(view.eye) < 6) {
            local(home.at, P);
            mesh.position.lerpVectors(b.start.p, P.p, ease(t)); mesh.position.y += Math.sin(Math.PI * t) * 0.35;
            mesh.quaternion.slerpQuaternions(b.start.q, P.q, ease(t));
            mesh.scale.setScalar(THREE.MathUtils.lerp(b.start.s, P.s, ease(t)));
          } else mesh.scale.setScalar(Math.max(0.001, b.start.s * (1 - t)));
          if (t >= 1) gone.push(b);
        } else if (b.t < FLIGHT) {
          // С полки — дугой над бортом, потом вниз на своё место.
          if (!b.start) {
            const p = new THREE.Vector3(b.pos.x, 1.5, b.pos.z); const q = b.q.clone(); const sc = new THREE.Vector3(s, s, s);
            if (piece.from) new THREE.Matrix4().multiplyMatrices(inv, piece.from).decompose(p, q, sc);
            b.start = { p, q, s: sc.x };
            b.start.p.applyMatrix4(g.matrixWorld); // запоминаем в мире: тележка во время полёта едет
          }
          b.t = Math.min(FLIGHT, b.t + dt);
          const t = b.t / FLIGHT;
          const from = tmp.copy(b.start.p).applyMatrix4(inv);
          const over = Math.max(hold.over, b.pos.y + 0.12);
          if (t < 0.72) {
            const e = ease(t / 0.72);
            mesh.position.set(THREE.MathUtils.lerp(from.x, b.pos.x, e), THREE.MathUtils.lerp(from.y, over, e) + Math.sin(Math.PI * e) * 0.16, THREE.MathUtils.lerp(from.z, b.pos.z, e));
          } else {
            const e = (t - 0.72) / 0.28;
            mesh.position.set(b.pos.x, THREE.MathUtils.lerp(over, b.pos.y, e * e), b.pos.z);
          }
          mesh.quaternion.slerpQuaternions(b.start.q, b.q, ease(Math.min(1, t / 0.8)));
          mesh.scale.setScalar(THREE.MathUtils.lerp(b.start.s, s, ease(t)));
        } else if (piece.instant) {
          mesh.position.copy(b.pos); mesh.quaternion.copy(b.q); mesh.scale.setScalar(s); piece.instant = false;
        } else {
          mesh.position.lerp(b.pos, k); mesh.quaternion.slerp(b.q, k);
          mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, s, k));
        }
      }
      for (const b of gone) { b.mesh.removeFromParent(); pieceGone(b.piece); }
      if (gone.length) bodies.current = bodies.current.filter((b) => !gone.includes(b));
    };
    return () => { frame.current = null; };
  });
  useFrame(({ camera }, dt) => { if (!armed) own.current?.(camera, dt);
  });

  return (
    <group ref={root}>
      <group ref={limb} visible={false}>
        <mesh ref={sleeve} geometry={look.sleeve} material={handMaterial} />
        <mesh ref={palm} geometry={look.hand} material={handMaterial} />
      </group>
    </group>
  );
}
