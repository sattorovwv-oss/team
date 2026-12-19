import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { player, SIP, sip, useStore } from '../store';
import { Basket } from './Basket';
import type { Counter, Layout, Vec2 } from './layout';
import { heroHands, Person } from './People';
import { counterTexture, girihTexture } from './tajik';
import { hits, overrun, steer } from './trolley';
import { TrolleyModel } from './TrolleyModel';
import { camMode, holdNow } from './cam';
import { rand, visualOf } from './visuals';

const std = (color: string, p: object = {}) => <meshStandardMaterial color={color} roughness={0.6} {...p} />;

export function Counters({ layout }: { layout: Layout }) {
  return layout.counters.map((c, i) => <Till key={i} c={c} active={i === 0} />);
}

function Till({ c, active }: { c: Counter; active: boolean }) {
  const { len, width: w } = c;
  const brand = useMemo(() => counterTexture(), []);
  useEffect(() => () => brand.dispose(), [brand]);
  return (
    <group position={[c.x, 0, c.z]}>
      <mesh position-y={0.42} castShadow receiveShadow><boxGeometry args={[w, 0.84, len]} />{std('#54565c')}</mesh>
      <mesh position-y={0.87}><boxGeometry args={[w + 0.06, 0.06, len + 0.06]} />{std('#c8c6c2', { metalness: 0.3, roughness: 0.4 })}</mesh>
      <mesh position={[-0.05, 0.905, len * 0.17]}><boxGeometry args={[w * 0.62, 0.012, len * 0.6]} />{std('#1d1d1f', { roughness: 0.9 })}</mesh>
      <mesh position={[-0.05, 0.906, -len * 0.22]}><boxGeometry args={[0.34, 0.014, 0.3]} />{std('#101012', { metalness: 0.5, roughness: 0.2 })}</mesh>
      <mesh position={[-0.05, 0.915, -len * 0.22]}><boxGeometry args={[0.24, 0.004, 0.012]} /><meshBasicMaterial color="#ff3030" toneMapped={false} /></mesh>
      {([[-w / 2 - 0.006, 0, -Math.PI / 2, len], [w / 2 + 0.006, 0, Math.PI / 2, len], [0, len / 2 + 0.006, 0, w], [0, -len / 2 - 0.006, Math.PI, w]] as const).map(([x, z, r, size]) => (
        <mesh key={r} position={[x, 0.45, z]} rotation-y={r}><planeGeometry args={[size, 0.74]} /><meshStandardMaterial map={brand} roughness={0.8} /></mesh>
      ))}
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
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const man = ref.current!;
    const arm = man.children[2];
    man.position.y = Math.sin(t * 1.6) * 0.006;
    const scanning = useStore.getState().panel?.kind === 'checkout';
    arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, scanning ? -1.05 + Math.sin(t * 5) * 0.18 : -0.12, 0.1);
  });
  return <group position={[x, 0, z]} rotation-y={-1.07}><Person ref={ref} shirt="#f3ead6" badge folk castShadow /></group>;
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
        return <mesh key={l.productId} position={[-0.05 + (rand(i) - 0.5) * 0.2, 0.915, 0.1 + i * 0.24]} rotation-y={-Math.PI / 2} geometry={v?.geometry} material={v?.material} />;
      })}
    </group>
  );
}

export function Scale({ at }: { at: Vec2 }) {
  const wood = useMemo(() => { const t = girihTexture(); t.repeat.set(2, 3); return t; }, []);
  useEffect(() => () => wood.dispose(), [wood]);
  return (
    <group position={[at.x, 0, at.z]}>
      <mesh position-y={0.42} castShadow><boxGeometry args={[0.56, 0.84, 0.56]} /><meshStandardMaterial map={wood} roughness={0.8} /></mesh>
      <mesh position-y={0.86}><boxGeometry args={[0.62, 0.05, 0.62]} />{std('#3b3b42')}</mesh>
      <mesh position-y={0.94}><boxGeometry args={[0.44, 0.1, 0.4]} />{std('#eceae5')}</mesh>
      <mesh position-y={1.005}><boxGeometry args={[0.46, 0.02, 0.42]} />{std('#cfd3d6', { metalness: 0.8, roughness: 0.25 })}</mesh>
      <mesh position={[0, 1.2, -0.2]}><cylinderGeometry args={[0.02, 0.02, 0.4]} />{std('#999')}</mesh>
      <mesh position={[0, 1.4, -0.18]} rotation-x={-0.2}><boxGeometry args={[0.4, 0.26, 0.05]} />{std('#222428')}</mesh>
      <mesh position={[0, 1.4, -0.15]} rotation-x={-0.2}><planeGeometry args={[0.35, 0.2]} /><meshBasicMaterial color="#8ff0b0" toneMapped={false} /></mesh>
    </group>
  );
}

export function Trolley({ layout }: { layout: Layout }) {
  const ref = useRef<THREE.Group>(null);
  const hands = useRef<THREE.Mesh>(null);
  const hero = useStore((s) => s.hero);
  const arms = useMemo(() => heroHands(hero), [hero]);
  useEffect(() => () => arms.dispose(), [arms]);

  useFrame((_, dt) => {
    const node = ref.current!;
    const { trolley, panel } = useStore.getState();
    if (!trolley) return;
    // Тележка всегда перед покупателем — по его направлению (player.heading), а не по взгляду камеры.
    const hold = holdNow();
    const want = panel?.kind === 'checkout' ? 1.5 : steer(layout, player.x, player.z, player.heading, player.swing, hold);
    // Меняем сторону, когда тележка уже за краем экрана: иначе она проехала бы сквозь полку на глазах.
    if (want * player.swing < 0 && Math.abs(player.swing) > 1) player.swing *= -1;
    // На быстром повороте тележка может задеть угол полки — тогда отводим её резче.
    const bump = hits(layout.solids, player.x, player.z, player.heading + player.swing, hold);
    player.swing += (want - player.swing) * (1 - Math.exp(-dt * (bump ? 22 : 8)));
    const a = player.heading + player.swing;
    const wall = overrun(layout, player.x, player.z, a, hold);
    node.position.set(player.x - Math.sin(a) * hold + wall.x, 0, player.z - Math.cos(a) * hold + wall.z);
    hands.current!.visible = camMode.now === 'eyes' && Math.abs(player.swing) < 0.12; // тележка отъехала — руки свободны
    node.rotation.y = a;
  });

  return (
    <group ref={ref}>
      <TrolleyModel />
      <mesh ref={hands} geometry={arms}><meshStandardMaterial vertexColors roughness={0.65} /></mesh>
      <Basket trolley={ref} />
    </group>
  );
}

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Насколько рука поднята для глотка кофе: 0 — стакан внизу, 1 — у рта. */
export function sipLift() {
  const t = (performance.now() / 1000 - sip.at) / SIP;
  if (t < 0 || t >= 1) return 0;
  return t < 0.3 ? smooth(t / 0.3) : t < 0.7 ? 1 : 1 - smooth((t - 0.7) / 0.3);
}
const SHOULDER = 1.32; const REACH = 0.555; // плечо фигуры и длина руки до кисти
/** Угол левой руки со стаканом кофе (со спины): чуть вперёд, на глоток — ко рту. */
export const cupArm = (k: number) => -0.6 - 1.55 * k;
/** Наклон той же руки вбок: на глотке — к середине, ко рту. */
const cupSide = (k: number) => 0.08 - 0.3 * k;
/** Где кисть левой руки со стаканом, в мире (как Person: сначала наклон вбок, потом вперёд). */
export function cupHand(k: number) {
  const a = cupArm(k); const b = cupSide(k); const h = player.heading;
  const down = REACH * Math.cos(b);
  const fwd = -down * Math.sin(a); const left = 0.25 + REACH * Math.sin(b);
  return new THREE.Vector3(
    player.x - Math.sin(h) * fwd - Math.cos(h) * left,
    SHOULDER - down * Math.cos(a),
    player.z - Math.cos(h) * fwd + Math.sin(h) * left,
  );
}

/** Сам покупатель, виден в режиме камеры со спины: идёт, с тележкой — держит ручку, с корзинкой — несёт её в правой руке. */
export function Me() {
  const me = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const step = useRef({ phase: 0, size: 0, x: 0, z: 0 });
  const hero = useStore((s) => s.hero);

  useFrame((_, dt) => {
    const self = me.current!;
    const eyes = camMode.now === 'eyes';
    self.visible = !eyes;
    const st = step.current;
    const way = Math.hypot(player.x - st.x, player.z - st.z);
    st.x = player.x; st.z = player.z;
    if (eyes) return;
    self.position.set(player.x, 0, player.z);
    self.rotation.y = player.heading + Math.PI; // фигура смотрит в +z, покупатель при heading = 0 — в −z
    st.phase += way * 4.2;
    st.size += (Math.min(1, way / Math.max(dt, 0.001) / 2) * 0.55 - st.size) * (1 - Math.exp(-dt * 8));
    const swing = Math.sin(st.phase) * st.size;
    // armL стоит в x = −0.25: у фигуры, повёрнутой лицом в +z, это правая рука.
    const [, right, left, legL, legR] = body.current!.children;
    legR.rotation.x = swing;
    legL.rotation.x = -swing;
    const carry = useStore.getState().carry;
    if (carry === 'cart') {
      right.rotation.x = left.rotation.x = -0.95 * (1 - Math.min(1, Math.abs(player.swing) / 0.5));
    } else {
      // Свободные руки качаются в такт шагам, навстречу ногам; с корзинкой правая рука держит её внизу.
      right.rotation.x = carry === 'basket' ? -0.08 : swing * 0.7;
      left.rotation.x = -swing * 0.7;
    }
    right.rotation.z = carry === 'basket' ? -0.15 : -0.08; // с корзинкой рука чуть в сторону — к её ручке
    // Кофе в левой руке: рука держит стакан перед собой и поднимает ко рту на глоток.
    const cup = useStore.getState().cup;
    if (cup === 'hand' || cup === 'hot' || cup === 'lid') {
      const k = sipLift();
      left.rotation.x = cupArm(k);
      left.rotation.z = cupSide(k);
    } else left.rotation.z = 0.08;
  });

  return (
    <group ref={me} visible={false}>
      <Person ref={body} hero={hero} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.012}><circleGeometry args={[0.3, 24]} /><meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} /></mesh>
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
