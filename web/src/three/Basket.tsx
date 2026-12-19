import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useStore } from '../store';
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

interface Body { piece: Piece; mesh: THREE.Mesh; mid: THREE.Vector3; dims: THREE.Vector3; ball: boolean; pos: THREE.Vector3; q: THREE.Quaternion; fits: boolean; t: number; start: { p: THREE.Vector3; q: THREE.Quaternion; s: number } | null; fall: number }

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

/** Товар в тележке: каждая штука отдельно, прилетает с полки и возвращается на неё. */
export function Basket({ trolley, hold = CART }: { trolley: RefObject<THREE.Group | null>; hold?: Hold }) {
  const root = useRef<THREE.Group>(null);
  const packer = useMemo(() => new Packer(hold), [hold]);
  const FULL = hold.full;
  const bodies = useRef<Body[]>([]);
  const version = useRef(-1);

  // Меши общие по форме и материалу: освобождать нечего, только убрать из сцены.
  useEffect(() => () => { bodies.current.forEach((b) => b.mesh.removeFromParent()); bodies.current = []; version.current = -1; }, []);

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
    return { piece, mesh, mid: box.getCenter(new THREE.Vector3()), dims, ball, pos: new THREE.Vector3(), q: new THREE.Quaternion(), fits: true, t: piece.instant ? FLIGHT : 0, start: null, fall: 0 };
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
    for (const b of bodies.current) if (b.piece.leaving && b.fall === 0) { b.fall = 1; b.t = 0; b.start = null; }
  };

  useFrame(({ camera }, step) => {
    view.eye.copy(camera.position);
    camera.getWorldDirection(view.dir);
    const g = root.current!;
    const dt = Math.min(step, 0.05);
    if (version.current !== basket.version) { version.current = basket.version; update(); }
    if (!bodies.current.length) return;
    trolley.current?.updateWorldMatrix(true, true);
    inv.copy(g.matrixWorld).invert();
    const k = 1 - Math.exp(-dt * 11);
    const s = packer.scale;
    const gone: Body[] = [];
    for (const b of bodies.current) {
      const { mesh, piece } = b;
      mesh.visible = b.fits || !!piece.leaving;
      if (piece.leaving) {
        b.t += dt;
        const t = Math.min(1, b.t / (piece.leaving === 'paid' ? 0.35 : FLIGHT));
        b.start ??= { p: mesh.position.clone(), q: mesh.quaternion.clone(), s: mesh.scale.x };
        const home = piece.leaving === 'shelf' ? piece.home : null;
        if (home && tmp.setFromMatrixPosition(home.at).distanceTo(view.eye) < 6) {
          const local = new THREE.Matrix4().multiplyMatrices(inv, home.at);
          const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3();
          local.decompose(p, q, sc);
          mesh.position.lerpVectors(b.start.p, p, ease(t)); mesh.position.y += Math.sin(Math.PI * t) * 0.35;
          mesh.quaternion.slerpQuaternions(b.start.q, q, ease(t));
          mesh.scale.setScalar(THREE.MathUtils.lerp(b.start.s, sc.x, ease(t)));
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
  });

  return <group ref={root} />;
}
