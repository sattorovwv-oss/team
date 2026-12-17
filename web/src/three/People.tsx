import { useFrame } from '@react-three/fiber';
import { type Ref, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { join, shirtOf, useCrowd, walk, walkers } from '../presence';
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

function build(shirt: string, badge: boolean) {
  return {
    body: mergeGeometries([
      part(new THREE.CapsuleGeometry(0.22, 0.36, 6, 18), shirt, [0, 1.12, 0], [1, 1, 0.62]),
      part(new THREE.CylinderGeometry(0.055, 0.065, 0.12), SKIN, [0, 1.47, 0]),
      part(new THREE.SphereGeometry(0.12, 20, 16), SKIN, [0, 1.62, 0], [0.86, 1.1, 0.95]),
      part(new THREE.SphereGeometry(0.122, 20, 12, 0, 6.3, 0, 1.75), '#2c1d16', [0, 1.67, -0.022], [0.95, 1, 1]),
      ...[-0.04, 0.04].map((x) => part(new THREE.SphereGeometry(0.013, 8, 8), '#1b1512', [x, 1.625, 0.107])),
      part(new THREE.SphereGeometry(0.028, 10, 8), '#a5524a', [0, 1.57, 0.112], [1, 0.3, 0.4]),
      ...(badge ? [part(new THREE.BoxGeometry(0.09, 0.035, 0.01), '#ffffff', [0.1, 1.24, 0.135])] : []),
    ])!,
    arm: mergeGeometries([
      part(new THREE.CapsuleGeometry(0.058, 0.44, 4, 10), shirt, [0, -0.26, 0]),
      part(new THREE.SphereGeometry(0.055, 10, 10), SKIN, [0, -0.55, 0]),
    ])!,
    leg: part(new THREE.CapsuleGeometry(0.085, 0.66, 4, 12), '#25272b', [0, -0.38, 0]),
  };
}
const built = new Map<string, ReturnType<typeof build>>();
function figure(shirt: string, badge: boolean) {
  const key = shirt + badge;
  if (!built.has(key)) built.set(key, build(shirt, badge));
  return built.get(key)!;
}

/** Человек смотрит в +z. Дети группы по порядку: тело, левая и правая рука, левая и правая нога; двигает их тот, кто рисует. */
export function Person({ shirt, badge = false, castShadow, ref }: { shirt: string; badge?: boolean; castShadow?: boolean; ref: Ref<THREE.Group> }) {
  const g = useMemo(() => figure(shirt, badge), [shirt, badge]);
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
    s.swing += (steer(layout, w.x, w.z, w.yaw, s.swing, ARM) - s.swing) * (1 - Math.exp(-dt * 10));
    const a = w.yaw + s.swing;
    const wall = overrun(layout, w.x, w.z, a, ARM);
    const trolley = cart.current!;
    trolley.position.set(w.x - Math.sin(a) * ARM + wall.x, 0, w.z - Math.cos(a) * ARM + wall.z);
    trolley.rotation.y = a;
    trolley.visible = node.visible;
    const hold = -0.95 * (1 - Math.min(1, Math.abs(s.swing) / 0.5));
    armL.rotation.x = armR.rotation.x = hold;
  });
  return (
    <>
      <group ref={place}>
        <Person ref={man} shirt={shirtOf(id)} />
        {chosen && <Mark />}
        {/* Тени в зале посчитаны заранее, поэтому под идущим человеком просто тёмный круг */}
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}><circleGeometry args={[0.3, 24]} /><meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} /></mesh>
      </group>
      <group ref={cart}><TrolleyModel /></group>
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
