import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { player, useStore } from '../store';
import { type Counter, type Layout, rayBox, type Vec2 } from './layout';
import { canvasTexture } from './textures';
import { rand, visualOf } from './visuals';

const std = (color: string, p: object = {}) => <meshStandardMaterial color={color} roughness={0.6} {...p} />;

export function Counters({ layout }: { layout: Layout }) {
  return layout.counters.map((c, i) => <Till key={i} c={c} active={i === 0} />);
}

function Till({ c, active }: { c: Counter; active: boolean }) {
  const { len, width: w } = c;
  const brand = useMemo(() => canvasTexture(512, 64, (g) => {
    g.fillStyle = '#d8232a'; g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#fff'; g.font = 'italic 800 44px "Rubik Variable"'; g.textAlign = 'center'; g.fillText('korzinka', 256, 47);
  }), []);
  useEffect(() => () => brand.dispose(), [brand]);
  return (
    <group position={[c.x, 0, c.z]}>
      <mesh position-y={0.42} castShadow receiveShadow><boxGeometry args={[w, 0.84, len]} />{std('#54565c')}</mesh>
      <mesh position-y={0.87}><boxGeometry args={[w + 0.06, 0.06, len + 0.06]} />{std('#c8c6c2', { metalness: 0.3, roughness: 0.4 })}</mesh>
      <mesh position={[-0.05, 0.905, len * 0.17]}><boxGeometry args={[w * 0.62, 0.012, len * 0.6]} />{std('#1d1d1f', { roughness: 0.9 })}</mesh>
      <mesh position={[-0.05, 0.906, -len * 0.22]}><boxGeometry args={[0.34, 0.014, 0.3]} />{std('#101012', { metalness: 0.5, roughness: 0.2 })}</mesh>
      <mesh position={[-0.05, 0.915, -len * 0.22]}><boxGeometry args={[0.24, 0.004, 0.012]} /><meshBasicMaterial color="#ff3030" toneMapped={false} /></mesh>
      <mesh position={[-w / 2 - 0.032, 0.62, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[len, 0.22]} /><meshStandardMaterial map={brand} /></mesh>
      {/* монитор кассира */}
      <mesh position={[0.26, 1.12, -len * 0.4]}><cylinderGeometry args={[0.02, 0.02, 0.45]} />{std('#222')}</mesh>
      <mesh position={[0.26, 1.36, -len * 0.4]} rotation-y={0.5}><boxGeometry args={[0.38, 0.26, 0.03]} />{std('#17181a')}</mesh>
      <mesh position={[-0.28, 1.06, -len * 0.4]} rotation-x={-0.5}><boxGeometry args={[0.1, 0.18, 0.04]} />{std('#20242a')}</mesh>
      {active && <Cashier x={w / 2 + 0.42} z={-len * 0.16} />}
      {active && <Belt len={len} />}
    </group>
  );
}

function Cashier({ x, z }: { x: number; z: number }) {
  const ref = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ref.current!.position.y = Math.sin(t * 1.6) * 0.006;
    const scanning = useStore.getState().panel?.kind === 'checkout';
    arm.current!.rotation.x = THREE.MathUtils.lerp(arm.current!.rotation.x, scanning ? -1.05 + Math.sin(t * 5) * 0.18 : -0.12, 0.1);
  });
  const skin = '#d9a98a';
  return (
    <group position={[x, 0, z]} rotation-y={-1.07}>
      <group ref={ref}>
        {[-0.1, 0.1].map((q) => <mesh key={q} position={[q, 0.42, 0]}><capsuleGeometry args={[0.085, 0.66, 4, 12]} />{std('#25272b')}</mesh>)}
        <mesh position-y={1.12} scale={[1, 1, 0.62]} castShadow><capsuleGeometry args={[0.22, 0.36, 6, 18]} />{std('#d8232a')}</mesh>
        <mesh position={[0.1, 1.24, 0.135]}><boxGeometry args={[0.09, 0.035, 0.01]} />{std('#fff')}</mesh>
        <mesh position-y={1.47}><cylinderGeometry args={[0.055, 0.065, 0.12]} />{std(skin)}</mesh>
        <mesh position-y={1.62} scale={[0.86, 1.1, 0.95]}><sphereGeometry args={[0.12, 20, 16]} />{std(skin)}</mesh>
        <mesh position={[0, 1.67, -0.022]} scale={[0.95, 1, 1]}><sphereGeometry args={[0.122, 20, 12, 0, 6.3, 0, 1.75]} />{std('#2c1d16')}</mesh>
        {[-0.04, 0.04].map((q) => <mesh key={q} position={[q, 1.625, 0.107]}><sphereGeometry args={[0.013, 8, 8]} />{std('#1b1512')}</mesh>)}
        <mesh position={[0, 1.57, 0.112]} scale={[1, 0.3, 0.4]}><sphereGeometry args={[0.028, 10, 8]} />{std('#a5524a')}</mesh>
        <group position={[-0.25, 1.32, 0]} rotation-z={-0.08}><mesh position-y={-0.26}><capsuleGeometry args={[0.058, 0.44, 4, 10]} />{std('#d8232a')}</mesh><mesh position-y={-0.55}><sphereGeometry args={[0.055, 10, 10]} />{std(skin)}</mesh></group>
        <group ref={arm} position={[0.25, 1.32, 0]} rotation-z={0.08}><mesh position-y={-0.26}><capsuleGeometry args={[0.058, 0.44, 4, 10]} />{std('#d8232a')}</mesh><mesh position-y={-0.55}><sphereGeometry args={[0.055, 10, 10]} />{std(skin)}</mesh></group>
      </group>
    </group>
  );
}

/** Покупки на ленте: после скана уезжают за сканер. */
function Belt({ len }: { len: number }) {
  const session = useStore((s) => s.session);
  const products = useStore((s) => s.products);
  const ref = useRef<THREE.Group>(null);
  const done = session?.scannedCount ?? 0;
  useFrame((_, dt) => {
    ref.current?.children.forEach((m, i) => {
      const z = i < done ? -len * 0.36 - (i % 3) * 0.1 : len * (-0.04) + (i - done) * 0.24;
      const k = 1 - Math.exp(-dt * 7);
      m.position.z += (z - m.position.z) * k;
      m.visible = m.position.z < len * 0.47;
    });
  });
  if (!session) return null;
  return (
    <group ref={ref}>
      {session.items.map((l, i) => {
        const p = products.get(l.productId);
        const v = p && visualOf(p);
        return <mesh key={l.productId} position={[-0.05 + (rand(i) - 0.5) * 0.2, 0.915, 0.1 + i * 0.24]} rotation-y={-Math.PI / 2} geometry={v?.geometry} material={v?.material} castShadow />;
      })}
    </group>
  );
}

export function Scale({ at }: { at: Vec2 }) {
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh position-y={0.42} castShadow><boxGeometry args={[0.56, 0.84, 0.56]} />{std('#7a5238')}</mesh>
      <mesh position-y={0.86}><boxGeometry args={[0.62, 0.05, 0.62]} />{std('#3b3b42')}</mesh>
      <mesh position-y={0.94}><boxGeometry args={[0.44, 0.1, 0.4]} />{std('#eceae5')}</mesh>
      <mesh position-y={1.005}><boxGeometry args={[0.46, 0.02, 0.42]} />{std('#cfd3d6', { metalness: 0.8, roughness: 0.25 })}</mesh>
      <mesh position={[0, 1.2, -0.2]}><cylinderGeometry args={[0.02, 0.02, 0.4]} />{std('#999')}</mesh>
      <mesh position={[0, 1.4, -0.18]} rotation-x={-0.2}><boxGeometry args={[0.4, 0.26, 0.05]} />{std('#222428')}</mesh>
      <mesh position={[0, 1.4, -0.15]} rotation-x={-0.2}><planeGeometry args={[0.35, 0.2]} /><meshBasicMaterial color="#8ff0b0" toneMapped={false} /></mesh>
    </group>
  );
}

const bar = (a: [number, number, number], b: [number, number, number], r: number) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  return new THREE.CylinderGeometry(r, r, dir.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};

/** Тележка: корзина смотрит в −z, ручка у покупателя. */
function useTrolley() {
  return useMemo(() => {
    const wires: THREE.BufferGeometry[] = [];
    const near = { w: 0.27, z: 0, y0: 0.5, y1: 0.93 };
    const far = { w: 0.2, z: -0.78, y0: 0.6, y1: 0.86 };
    const at = (t: number, v: number, s: number): [number, number, number] => {
      const w = near.w + (far.w - near.w) * t;
      const y0 = near.y0 + (far.y0 - near.y0) * t;
      const y1 = near.y1 + (far.y1 - near.y1) * t;
      return [s * w * (0.82 + 0.18 * v), y0 + (y1 - y0) * v, far.z * t];
    };
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 12; i++) wires.push(bar(at(i / 12, 0, s), at(i / 12, 1, s), 0.0035));
      for (let i = 0; i <= 4; i++) wires.push(bar(at(0, i / 4, s), at(1, i / 4, s), i % 4 ? 0.0035 : 0.008));
    }
    for (let i = 0; i <= 8; i++) {
      const s = -1 + i / 4;
      wires.push(bar(at(0, 0, s), at(1, 0, s), 0.0035), bar(at(1, 0, s), at(1, 1, s), 0.0035));
      if (i % 2 === 0) wires.push(bar(at(0, 0, s), at(0, 0.8, s), 0.0035));
    }
    for (let i = 0; i <= 4; i++) wires.push(bar(at(1, i / 4, -1), at(1, i / 4, 1), i % 4 ? 0.0035 : 0.008));
    for (let i = 0; i <= 8; i++) wires.push(bar(at(i / 8, 0, -1), at(i / 8, 0, 1), 0.0035));
    for (const s of [-1, 1]) {
      wires.push(bar([s * 0.25, 0.14, 0.02], [s * 0.27, 1, 0.1], 0.012), bar([s * 0.25, 0.14, 0.02], [s * 0.2, 0.14, -0.72], 0.012));
    }
    const handle = [bar([-0.29, 1, 0.12], [0.29, 1, 0.12], 0.015)];
    const wheels = [[-0.24, 0], [0.24, 0], [-0.19, -0.7], [0.19, -0.7]].map(([x, z]) => new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14).rotateZ(Math.PI / 2).translate(x, 0.055, z));
    return { wires: mergeGeometries(wires)!, handle: mergeGeometries(handle)!, wheels: mergeGeometries(wheels)! };
  }, []);
}

export function Trolley({ layout }: { layout: Layout }) {
  const g = useTrolley();
  const ref = useRef<THREE.Group>(null);
  const swing = useRef(0);
  const cart = useStore((s) => s.cart);
  const products = useStore((s) => s.products);

  useFrame((_, dt) => {
    const node = ref.current!;
    const { trolley, panel } = useStore.getState();
    if (!trolley) return;
    // Перед полкой тележка отъезжает вбок, чтобы не закрывать товар.
    const d = { x: -Math.sin(player.yaw), y: 0, z: -Math.cos(player.yaw) };
    const free = Math.min(...layout.solids.map((b) => rayBox({ x: player.x, y: 0.7, z: player.z }, d, b)));
    const want = panel?.kind === 'checkout' ? 1.5 : THREE.MathUtils.clamp((2.5 - free) / 0.8, 0, 1) * 1.3;
    swing.current += (want - swing.current) * (1 - Math.exp(-dt * 8));
    const a = player.yaw + swing.current;
    node.position.set(player.x - Math.sin(a) * 1.16, 0, player.z - Math.cos(a) * 1.16);
    node.rotation.y = a;
  });

  return (
    <group ref={ref}>
      <mesh geometry={g.wires}><meshStandardMaterial color="#b9bdc2" metalness={0.75} roughness={0.3} /></mesh>
      <mesh geometry={g.handle}>{std('#d8232a')}</mesh>
      <mesh geometry={g.wheels}>{std('#222')}</mesh>
      {cart?.items.slice(0, 14).map((l, i) => {
        const p = products.get(l.productId) ?? l.product;
        const v = visualOf(p);
        return (
          <mesh key={l.productId} geometry={v.geometry} material={v.material}
            position={[((i % 3) - 1) * 0.11, 0.6 + Math.floor(i / 9) * 0.14, -0.16 - (Math.floor(i / 3) % 3) * 0.2]}
            rotation={[-0.35 + rand(i) * 0.3, rand(i + 9) * 1.4 - 0.7, rand(i + 5) * 0.5 - 0.25]} scale={0.8} />
        );
      })}
    </group>
  );
}

/** Красные стрелки на полу до цели. */
export function RouteArrows() {
  const route = useStore((s) => s.route);
  const ref = useRef<THREE.InstancedMesh>(null);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.2); s.lineTo(0.17, 0); s.lineTo(0.17, -0.12); s.lineTo(0, 0.07); s.lineTo(-0.17, -0.12); s.lineTo(-0.17, 0); s.closePath();
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  }, []);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    let n = 0;
    const pts = route?.points ?? [];
    for (let i = 0; i < pts.length - 1 && n < 100; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      for (let d = 0.3; d < len && n < 100; d += 0.6) {
        mesh.setMatrixAt(n++, new THREE.Matrix4().makeRotationY(yaw).setPosition(a.x + ((b.x - a.x) * d) / len, 0.02, a.z + ((b.z - a.z) * d) / len));
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }, [route]);
  useFrame(({ clock }) => { (ref.current!.material as THREE.MeshBasicMaterial).opacity = 0.75 + Math.sin(clock.elapsedTime * 4) * 0.2; });
  return (
    <instancedMesh ref={ref} args={[shape, undefined, 100]} frustumCulled={false}>
      <meshBasicMaterial color="#e8262e" transparent toneMapped={false} />
    </instancedMesh>
  );
}
