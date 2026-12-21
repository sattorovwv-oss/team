import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { player, useStore } from '../store';
import { Basket, HAND } from './Basket';
import type { Layout } from './layout';
import { heroLook } from './People';
import { camMode } from './cam';
import { Me, Trolley } from './Props';
import { canvasTexture } from './textures';
import { TrolleyModel } from './TrolleyModel';

// Чем покупатель носит товар: тележка или ручная корзинка. Взять можно у стойки слева от входа.

type Geo = THREE.BufferGeometry;
/** Окрашивает вершины, чтобы вся корзинка была одной склейкой. */
function paint(g: Geo, c: string) {
  const k = new THREE.Color(c); const n = g.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); return x;
}
/** Цилиндр между двумя точками. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 8) {
  const d = b.clone().sub(a);
  return new THREE.CylinderGeometry(r, r, d.length(), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const W = 0.42; const D = 0.3; const H = 0.23; // наружные размеры корзинки; ближний край в z = 0
/** Красная пластиковая корзинка с прорезями и двумя ручками. Пространство для товара совпадает с HAND. */
function basketGeo() {
  const red = '#d62b30'; const dark = '#a81d22'; const parts: Geo[] = [];
  parts.push(paint(new THREE.BoxGeometry(W, 0.016, D).translate(0, 0.008, -D / 2), dark));
  // Стенки из вертикальных планок с нижней полосой и толстым бортом сверху
  const wall = (len: number, at: (u: number) => [number, number], along: 'x' | 'z') => {
    const n = Math.round(len / 0.035);
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(-len / 2 + (i * len) / n);
      parts.push(paint(new THREE.BoxGeometry(along === 'x' ? 0.014 : 0.012, H - 0.03, along === 'x' ? 0.012 : 0.014).translate(x, H / 2, z), red));
    }
    const [x0, z0] = at(0);
    for (const [y, h] of [[0.035, 0.05], [H - 0.012, 0.024]]) parts.push(paint(new THREE.BoxGeometry(along === 'x' ? len + 0.012 : 0.016, h, along === 'x' ? 0.016 : len + 0.012).translate(x0, y, z0), h > 0.03 ? red : dark));
  };
  wall(W, (u) => [u, 0], 'x'); wall(W, (u) => [u, -D], 'x');
  wall(D, (u) => [-W / 2, -D / 2 + u], 'z'); wall(D, (u) => [W / 2, -D / 2 + u], 'z');
  // Ручки поднимаются с длинных сторон и сходятся над серединой
  for (const [z, tilt] of [[-0.012, -0.62], [-D + 0.012, 0.62]] as const) {
    parts.push(paint(new THREE.TorusGeometry(0.14, 0.009, 8, 22, Math.PI).rotateX(tilt).translate(0, H, z), '#262628'));
  }
  return mergeGeometries(parts)!;
}
let shared: Geo | null = null;
const basketShape = () => (shared ??= basketGeo());

export function BasketModel() {
  return <mesh geometry={basketShape()} castShadow dispose={null}><meshStandardMaterial vertexColors roughness={0.45} /></mesh>;
}

/** Корзинка в руке: перед покупателем справа внизу, слегка покачивается и догоняет поворот. */
function HandBasket() {
  const ref = useRef<THREE.Group>(null);
  const hero = useStore((s) => s.hero);
  const arm = useMemo(() => {
    const look = heroLook(hero);
    const hand = new THREE.Vector3(0, H + 0.13, -D / 2);
    return mergeGeometries([
      paint(bar(hand.clone().add(new THREE.Vector3(0.03, 0.04, 0.02)), new THREE.Vector3(0.26, -0.25, 0.55), 0.05, 12), look.coat),
      paint(new THREE.SphereGeometry(0.045, 14, 10).scale(1, 0.8, 1.2).translate(hand.x, hand.y, hand.z), look.skin),
    ])!;
  }, [hero]);
  useEffect(() => () => arm.dispose(), [arm]);
  const t = useRef(0);
  const hand = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const g = ref.current!; const step = Math.min(dt, 0.05);
    t.current += step;
    const eyes = camMode.now === 'eyes';
    hand.current!.visible = eyes;
    let want: THREE.Vector3;
    let yaw: number;
    if (eyes) {
      // Глазами — корзинка перед камерой справа внизу
      yaw = player.yaw;
      const fwd = 0.5; const right = 0.27;
      want = new THREE.Vector3(player.x - Math.sin(yaw) * fwd + Math.cos(yaw) * right, 1.06 + Math.sin(t.current * 2.1) * 0.004, player.z - Math.cos(yaw) * fwd - Math.sin(yaw) * right);
    } else {
      // Со спины — висит в правой руке фигуры (кисть ≈0,77 м над полом), ручками вдоль хода, чтобы не задевала ногу
      const h = player.heading;
      yaw = h + Math.PI / 2;
      const right = 0.33;
      const cx = player.x + Math.cos(h) * right; const cz = player.z - Math.sin(h) * right;
      // Начало корзинки — у её края: центр смещён на D/2 по её оси −z
      want = new THREE.Vector3(cx + Math.sin(yaw) * D / 2, 0.41, cz + Math.cos(yaw) * D / 2);
    }
    // Корзинка закреплена в руке: стоит ровно там, где рука, без догоняния — иначе на ходу она отставала.
    g.position.copy(want);
    g.rotation.set(0, yaw, 0);
  });
  return (
    <group ref={ref}>
      <BasketModel />
      <mesh ref={hand} geometry={arm}><meshStandardMaterial vertexColors roughness={0.65} /></mesh>
      <Basket trolley={ref} hold={HAND} />
    </group>
  );
}

/** То, что сейчас в руках у покупателя. */
export function Carry({ layout }: { layout: Layout }) {
  const carry = useStore((s) => s.carry);
  return (
    <>
      <Me />
      {carry === 'cart' && <Trolley layout={layout} />}
      {carry === 'basket' && <HandBasket />}
    </>
  );
}

/** Тележка или корзинка, оставленная на полу: с товаром внутри, пока покупатель её не заберёт. */
export function LeftCarrier() {
  const left = useStore((s) => s.left);
  const ref = useRef<THREE.Group>(null);
  if (!left) return null;
  return (
    <group ref={ref} position={[left.x, 0, left.z]} rotation-y={left.yaw}>
      {left.kind === 'cart'
        ? <><TrolleyModel /><Basket trolley={ref} /></>
        // Корзинка стоит ровно на полу, ближним краем к тому месту, откуда её поставили
        : <group position-z={D / 2}><BasketModel /><Basket trolley={ref} hold={HAND} /></group>}
    </group>
  );
}

/** Стойка у входа: ряд тележек ручками к двери и стопка корзинок; одну из них покупатель держит. */
export function Carriers({ layout }: { layout: Layout }) {
  const carry = useStore((s) => s.carry);
  const c = layout.carriers;
  const sign = useMemo(() => canvasTexture(512, 176, (g) => {
    g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(4, 4, 504, 168, 26); g.fill();
    g.fillStyle = '#d93a40'; g.beginPath(); g.roundRect(4, 4, 504, 48, [26, 26, 0, 0]); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 30px "Rubik Variable", sans-serif'; g.fillText('АРОБАЧА ВА САБАД', 256, 40);
    g.fillStyle = '#2b2829'; g.font = '600 44px "Rubik Variable", sans-serif'; g.fillText('Тележки и корзинки', 256, 112);
    g.fillStyle = '#655b58'; g.font = '500 26px "Rubik Variable", sans-serif'; g.fillText('Возьмите, чтобы складывать покупки', 256, 152);
  }), []);
  useEffect(() => () => sign.dispose(), [sign]);
  if (!c) return null;
  const carts = c.row.slice(carry === 'cart' ? 1 : 0);
  const baskets = carry === 'basket' ? 5 : 6;
  const z0 = c.row[c.row.length - 1].z - 0.82; const z1 = c.row[0].z + 0.15;
  return (
    <group>
      {carts.map((p, i) => <group key={i} position={[p.x, 0, p.z]}><TrolleyModel /></group>)}
      {/* Ограждение загончика для тележек */}
      {[0.12, 0.84].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.85, (z0 + z1) / 2]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, z1 - z0, 10]} /><meshStandardMaterial color="#c9cdd2" metalness={1} roughness={0.25} /></mesh>
          {[z0, z1].map((z) => <mesh key={z} position={[x, 0.425, z]}><cylinderGeometry args={[0.022, 0.026, 0.85, 10]} /><meshStandardMaterial color="#c9cdd2" metalness={1} roughness={0.25} /></mesh>)}
        </group>
      ))}
      {/* Табличка над тележками, лицом ко входу */}
      <mesh position={[0.48, 1.25, z1 + 0.01]}><cylinderGeometry args={[0.018, 0.018, 0.9, 8]} /><meshStandardMaterial color="#c9cdd2" metalness={1} roughness={0.25} /></mesh>
      <mesh position={[0.48, 1.78, z1 + 0.03]}><planeGeometry args={[0.92, 0.32]} /><meshStandardMaterial map={sign} transparent roughness={0.6} side={THREE.DoubleSide} /></mesh>
      {/* Стопка корзинок на низкой подставке */}
      <mesh position={[c.stack.x, 0.06, c.stack.z]} castShadow><boxGeometry args={[0.5, 0.12, 0.38]} /><meshStandardMaterial color="#5c5f66" metalness={1} roughness={0.4} /></mesh>
      {Array.from({ length: baskets }, (_, i) => <group key={i} position={[c.stack.x, 0.12 + i * 0.05, c.stack.z + D / 2]}><BasketModel /></group>)}
    </group>
  );
}
