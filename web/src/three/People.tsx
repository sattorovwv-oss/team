import { useFrame } from '@react-three/fiber';
import { type Ref, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heroOf } from '../heroes';
import { BasketModel } from './Carry';
import { handTurn } from './grip';
import { carryOf, join, useCrowd, walk, walkers } from '../presence';
import { player, useStore } from '../store';
import { startTalk, useTalk } from '../talk';
import { ARM, overrun, steer } from './trolley';
import { TrolleyModel } from './TrolleyModel';

type Vec3 = [number, number, number];
const SKIN = '#d9a98a';
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

/** Деталь фигуры. Цвет лежит в вершинах, поэтому детали склеиваются в одну сетку и человек рисуется за пять вызовов. */
function part(g: THREE.BufferGeometry, color: string, at: Vec3, scale: Vec3 = [1, 1, 1]) {
  const c = new THREE.Color(color);
  const rgb = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
  return g.scale(...scale).translate(...at).setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

function build(shirt: string, badge: boolean, folk: boolean) {
  return {
    body: mergeGeometries([
      part(new THREE.CapsuleGeometry(0.22, 0.36, 6, 18), shirt, [0, 1.12, 0], [1, 1, 0.62]),
      part(new THREE.CylinderGeometry(0.055, 0.065, 0.12), SKIN, [0, 1.47, 0]),
      part(new THREE.SphereGeometry(0.12, 20, 16), SKIN, [0, 1.62, 0], [0.86, 1.1, 0.95]),
      part(new THREE.SphereGeometry(0.122, 20, 12, 0, 6.3, 0, 1.75), '#2c1d16', [0, 1.67, -0.022], [0.95, 1, 1]),
      ...[-0.04, 0.04].map((x) => part(new THREE.SphereGeometry(0.013, 8, 8), '#1b1512', [x, 1.625, 0.107])),
      part(new THREE.SphereGeometry(0.028, 10, 8), '#a5524a', [0, 1.57, 0.112], [1, 0.3, 0.4]),
      ...(badge ? [part(new THREE.BoxGeometry(0.09, 0.035, 0.01), '#ffffff', [0.1, 1.24, 0.135])] : []),
      // Тоқӣ и вышитая кайма на рубашке
      ...(folk ? [
        part(new THREE.CylinderGeometry(0.1, 0.122, 0.075, 4, 1).rotateY(Math.PI / 4), '#17181c', [0, 1.765, -0.012]),
        ...[0, 1, 2, 3].map((i) => part(new THREE.SphereGeometry(0.017, 8, 6), '#ffffff', [Math.sin((i * Math.PI) / 2) * 0.083, 1.765, Math.cos((i * Math.PI) / 2) * 0.083 - 0.012], [1, 1.35, 1])),
        ...Array.from({ length: 9 }, (_, i) => part(new THREE.BoxGeometry(0.052, 0.04, 0.012), ['#b5161d', '#e2b13c', '#16405f'][i % 3], [0, 1.4 - i * 0.042, 0.128 + Math.sin((i / 8) * Math.PI) * 0.012])),
        ...[-1, 1].map((q) => part(new THREE.CylinderGeometry(0.064, 0.064, 0.05, 10), '#b5161d', [q * 0.21, 1.31, 0])),
      ] : []),
    ])!,
    arm: mergeGeometries([
      part(new THREE.CapsuleGeometry(0.058, 0.44, 4, 10), shirt, [0, -0.26, 0]),
      part(new THREE.SphereGeometry(0.055, 10, 10), SKIN, [0, -0.55, 0]),
    ])!,
    leg: part(new THREE.CapsuleGeometry(0.085, 0.66, 4, 12), '#25272b', [0, -0.38, 0]),
  };
}
interface Look { coat: string; inner: string; legs: string; skin: string; hair: string; puffy: boolean; style: 'fringe' | 'swept' | 'curly' }
export const heroLook = (n: number) => LOOKS[n] ?? LOOKS[0];
const LOOKS: Look[] = [
  { coat: '#1f2a4a', inner: '#17181b', legs: '#34343a', skin: '#e0a27c', hair: '#1b1615', puffy: true, style: 'fringe' },
  { coat: '#1c1c1f', inner: '#0f1012', legs: '#15161a', skin: '#d99c74', hair: '#17120f', puffy: true, style: 'swept' },
  { coat: '#f4f4f2', inner: '#f4f4f2', legs: '#26272c', skin: '#eab596', hair: '#4a2f20', puffy: false, style: 'curly' },
];
/** Стёганая куртка или рукав: валики один над другим. */
function quilt(r: number, h: number, rows: number, puff: number) {
  const pts = [new THREE.Vector2(0.001, 0)];
  for (let i = 0; i <= rows * 8; i++) { const t = i / (rows * 8); pts.push(new THREE.Vector2(r * (0.97 - 0.1 * t) - puff + Math.sqrt(Math.abs(Math.sin(t * rows * Math.PI))) * puff, t * h)); }
  pts.push(new THREE.Vector2(0.001, h));
  return new THREE.LatheGeometry(pts, 24);
}
function buildHero(n: number): ReturnType<typeof build> {
  const k = LOOKS[n];
  const ball = (r: number, color: string, at: Vec3, s?: Vec3) => part(new THREE.SphereGeometry(r, 18, 14), color, at, s);
  const box = (w: number, h: number, d: number, color: string, at: Vec3, tilt = 0) => part(new THREE.BoxGeometry(w, h, d).rotateZ(tilt), color, at);
  const body = [
    part(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 14), k.skin, [0, 1.44, 0]),
    // Голова крупная, как у персонажей на картинке
    ball(0.15, k.skin, [0, 1.63, 0], [0.88, 1.08, 0.92]), ball(0.1, k.skin, [0, 1.535, 0.03], [0.92, 0.7, 0.9]), ball(0.02, k.skin, [0, 1.6, 0.145], [0.85, 0.95, 1]),
    ...[-1, 1].flatMap((s) => [
      ball(0.032, k.skin, [s * 0.134, 1.61, 0], [0.5, 1, 0.8]),
      ball(0.026, '#ffffff', [s * 0.052, 1.64, 0.118], [1, 1.05, 0.6]), ball(0.0165, '#3a2114', [s * 0.051, 1.64, 0.129], [1, 1.05, 0.55]), ball(0.005, '#ffffff', [s * 0.051 + 0.005, 1.647, 0.139]),
      box(0.056, n < 2 ? 0.015 : 0.011, 0.016, k.hair, [s * 0.053, 1.686, 0.126], -s * 0.12),
    ]),
    n === 1 ? ball(0.036, '#ffffff', [0, 1.553, 0.112], [1, 0.36, 0.4]) : ball(0.028, '#b0604e', [0, 1.553, 0.117], [1, 0.22, 0.4]),
    ball(0.152, k.hair, [0, 1.685, -0.03], [0.93, 0.92, 0.95]),
  ];
  if (k.style === 'curly') {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996; const up = 1 - (i / 46) * 0.92; const r = Math.sqrt(1 - up * up);
      const z = Math.cos(a) * r * 0.145 - 0.025;
      if (z < 0.1 || up > 0.5) body.push(ball(0.031, i % 3 ? k.hair : '#5c3c29', [Math.sin(a) * r * 0.142, 1.69 + up * 0.135, z]));
    }
    body.push(ball(0.026, '#6b4631', [0, 1.49, 0.1], [0.9, 0.75, 0.5]));
  } else {
    for (let i = 0; i < 8; i++) {
      const q = i / 7 - 0.5;
      const low = k.style === 'fringe' ? 1.735 - (i % 2) * 0.012 - Math.abs(q) * 0.03 : 1.765 + q * -0.045;
      body.push(part(new THREE.SphereGeometry(0.042, 12, 10).scale(0.7, 1.35, 0.6).rotateZ(k.style === 'fringe' ? q * 0.9 + 0.35 : 1.1), k.hair, [q * 0.23, low, 0.112 - q * q * 0.24]));
    }
  }
  if (k.puffy) {
    body.push(
      part(quilt(0.25, 0.5, 5, 0.028), k.coat, [0, 0.86, 0], [1, 1, 0.68]), ball(0.21, k.coat, [0, 1.34, 0], [1.02, 0.42, 0.64]),
      part(new THREE.CylinderGeometry(0.062, 0.07, 0.5, 14), k.inner, [0, 1.12, 0.125], [1, 1, 0.75]),
      ...[-1, 1].map((s) => box(0.012, 0.5, 0.02, '#777a80', [s * 0.066, 1.12, 0.168])),
      part(new THREE.TorusGeometry(0.088, 0.032, 8, 20, 5).rotateZ(-0.93).rotateX(Math.PI / 2), k.coat, [0, 1.435, 0.01]),
    );
  } else {
    body.push(
      part(new THREE.CapsuleGeometry(0.205, 0.34, 6, 20), k.coat, [0, 1.15, 0], [1, 1, 0.62]),
      box(0.034, 0.46, 0.008, '#e2e2df', [0, 1.14, 0.126]), ...[0, 1, 2, 3].map((i) => ball(0.007, '#b9b9b4', [0, 1.28 - i * 0.09, 0.132])),
      ...[-1, 1].map((s) => box(0.07, 0.05, 0.03, '#ffffff', [s * 0.045, 1.405, 0.085], s * 0.6)),
      part(new THREE.CylinderGeometry(0.196, 0.196, 0.045, 22), '#111214', [0, 0.905, 0], [1, 1, 0.68]), box(0.05, 0.036, 0.012, '#b7bac0', [0, 0.905, 0.136]),
    );
  }
  body.push(ball(0.19, k.legs, [0, 0.84, 0], [1, 0.55, 0.66]));
  // Новогодняя шапка: красный колпак с белой опушкой и помпоном
  body.push(
    part(new THREE.ConeGeometry(0.15, 0.3, 20, 4, true).translate(0, 0.15, 0).rotateZ(-0.45), '#c0131c', [0, 1.77, -0.025]),
    part(new THREE.TorusGeometry(0.142, 0.035, 10, 26).rotateX(Math.PI / 2), '#f6f4ef', [0, 1.765, -0.02], [1, 1, 1.02]),
    ball(0.04, '#f6f4ef', [0.13, 1.99, -0.025]),
  );
  return {
    body: mergeGeometries(body)!,
    arm: mergeGeometries([
      k.puffy ? part(quilt(0.083, 0.5, 5, 0.014), k.coat, [0, -0.49, 0]) : part(new THREE.CapsuleGeometry(0.056, 0.42, 4, 12), k.coat, [0, -0.25, 0]),
      ball(0.075, k.coat, [0, -0.01, 0]), ball(0.05, k.skin, [0, -0.555, 0.005], [0.8, 1.15, 1]),
    ])!,
    leg: mergeGeometries([part(new THREE.CapsuleGeometry(0.082, 0.62, 4, 12), k.legs, [0, -0.36, 0]), ball(0.085, '#1a1a1c', [0, -0.755, 0.035], [0.85, 0.5, 1.45])])!,
  };
}
/** Кисть: центр ладони в нуле, пальцы вперёд (−z), ладонь вниз. */
const hand = (k: Look) => mergeGeometries([part(new THREE.SphereGeometry(0.042, 14, 12), k.skin, [0, 0, 0], [1, 0.72, 1.2]),
  ...[-1.5, -0.5, 0.5, 1.5].map((f) => part(new THREE.CapsuleGeometry(0.011, 0.034, 4, 8).rotateX(1.2), k.skin, [f * 0.021, -0.008, -0.042]))])!;
/** Рукав вдоль +y длиной h: у запястья (0) уже, у плеча (h) шире. */
const sleeve = (k: Look, h: number) => (k.puffy ? part(quilt(0.05, h, 8, 0.008).rotateX(Math.PI).translate(0, h, 0), k.coat, [0, 0, 0]) : part(new THREE.CylinderGeometry(0.052, 0.036, h, 16), k.coat, [0, h / 2, 0]));

/** Руки персонажа на ручке тележки: предплечья и кисти, видны от первого лица. sides: −1 левая, 1 правая. */
export function heroHands(n: number, sides = [-1, 1]) {
  const k = LOOKS[n];
  return mergeGeometries(sides.flatMap((s) => [sleeve(k, 0.72).translate(0, 0.03, 0).applyMatrix4(handTurn(s)), hand(k).translate(s * 0.19, 1.022, 0.15)]))!;
}
/** Правая рука отдельно, чтобы её двигать: рукав длиной 1 (растягивается до плеча) и кисть. */
export function heroArm(n: number) {
  const k = LOOKS[n];
  return { sleeve: sleeve(k, 1), hand: hand(k) };
}

const built = new Map<string, ReturnType<typeof build>>();
function figure(shirt: string, badge: boolean, folk: boolean, hero?: number) {
  const key = `${shirt}${badge}${folk}${hero}`;
  if (!built.has(key)) built.set(key, hero === undefined ? build(shirt, badge, folk) : buildHero(hero));
  return built.get(key)!;
}

/** Человек смотрит в +z. Дети группы по порядку: тело, левая и правая рука, левая и правая нога; двигает их тот, кто рисует. */
export function Person({ shirt = '', hero, badge = false, folk = false, castShadow, ref }: { shirt?: string; hero?: number; badge?: boolean; folk?: boolean; castShadow?: boolean; ref: Ref<THREE.Group> }) {
  const g = useMemo(() => figure(shirt, badge, folk, hero), [shirt, badge, folk, hero]);
  return (
    <group ref={ref} dispose={null}>
      <mesh geometry={g.body} material={cloth} castShadow={castShadow} />
      {[-1, 1].map((s) => <mesh key={`arm${s}`} geometry={g.arm} material={cloth} position={[s * 0.25, 1.32, 0]} rotation-z={s * 0.08} />)}
      {[-1, 1].map((s) => <mesh key={`leg${s}`} geometry={g.leg} material={cloth} position={[s * 0.1, 0.8, 0]} />)}
    </group>
  );
}

/** Метка над тем, с кем сейчас можно заговорить. */
const Mark = () => <mesh position-y={2.02} rotation-x={Math.PI}><coneGeometry args={[0.07, 0.13, 4]} /><meshBasicMaterial color="#ffdf3a" /></mesh>;

function Visitor({ id }: { id: string }) {
  const chosen = useTalk((s) => s.ready && (s.call ? s.call.id === id : s.near === id));
  const place = useRef<THREE.Group>(null);
  const man = useRef<THREE.Group>(null);
  const cart = useRef<THREE.Group>(null);
  const step = useRef({ phase: 0, size: 0, swing: 0 });
  const holds = carryOf(id);
  useFrame((_, dt) => {
    const w = walkers.get(id);
    if (!w) return;
    const way = walk(w, dt);
    const node = place.current!;
    node.position.set(w.x, 0, w.z);
    node.rotation.y = w.yaw + Math.PI; // игрок при yaw = 0 смотрит в −z
    node.visible = Math.hypot(w.x - player.x, w.z - player.z) > 0.6; // иначе камера окажется внутри фигуры
    const s = step.current;
    s.phase += way * 4.2;
    s.size += (Math.min(1, way / Math.max(dt, 0.001) / 2) * 0.55 - s.size) * (1 - Math.exp(-dt * 8));
    const swing = Math.sin(s.phase) * s.size;
    const [, armL, armR, legL, legR] = man.current!.children;
    legR.rotation.x = swing;
    legL.rotation.x = -swing;
    // Тележка впереди — руки на ручке; у полки она стоит рядом, и руки опущены.
    const { layout } = useStore.getState();
    if (!layout) return;
    // Корзинка в правой руке: рука опущена и держит её, левая машет в такт шагам
    if (holds === 'basket') { armR.rotation.x = 0.08; armL.rotation.x = swing * 0.8; return; }
    // Пустые руки: обе машут в такт шагам
    if (holds === 'none') { armR.rotation.x = swing * 0.8; armL.rotation.x = -swing * 0.8; return; }
    s.swing += (steer(layout, w.x, w.z, w.yaw, s.swing, ARM) - s.swing) * (1 - Math.exp(-dt * 10));
    const a = w.yaw + s.swing;
    const wall = overrun(layout, w.x, w.z, a, ARM);
    const trolley = cart.current;
    if (!trolley) return;
    trolley.position.set(w.x - Math.sin(a) * ARM + wall.x, 0, w.z - Math.cos(a) * ARM + wall.z);
    trolley.rotation.y = a;
    trolley.visible = node.visible;
    const hold = -0.95 * (1 - Math.min(1, Math.abs(s.swing) / 0.5));
    armL.rotation.x = armR.rotation.x = hold;
  });
  return (
    <>
      <group ref={place}>
        <Person ref={man} hero={heroOf(id)} />
        {chosen && <Mark />}
        {/* Тени в зале посчитаны заранее, поэтому под идущим человеком просто тёмный круг */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}><circleGeometry args={[0.3, 24]} /><meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} /></mesh>
        {holds === 'basket' && (
          // Ручка в кисти правой руки, длинная сторона вдоль шага
          <group position={[0.3, 0.4, 0]} rotation-y={Math.PI / 2}><group position-z={0.15}><BasketModel /></group></group>
        )}
      </group>
      {holds === 'cart' && <group ref={cart}><TrolleyModel /></group>}
    </>
  );
}

/** Другие покупатели, которые сейчас в магазине. */
export function Visitors() {
  const entered = useStore((s) => s.entered);
  const ids = useCrowd();
  useEffect(() => {
    if (!entered) return;
    const silence = startTalk(); // раньше join: ключ разговора закрепляем до того, как наш id увидят другие
    const leave = join();
    return () => { silence(); leave(); };
  }, [entered]);
  return ids.map((id) => <Visitor key={id} id={id} />);
}
