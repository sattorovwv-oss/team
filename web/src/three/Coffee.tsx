import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { player, SIP, sip, useStore } from '../store';
import { camMode } from './cam';
import { cupHand, sipLift } from './Props';
import type { Layout } from './layout';
import { heroLook } from './People';
import { girihTexture } from './tajik';
import { canvasTexture } from './textures';

// Кофейный уголок: стойка у левой стены, кофемашина, стопки стаканов и крышек.
// Стакан проходит путь: стопка → рука → машина → струя кофе → рука → крышка → глотки, пока не кончится.

const TOP = 0.9; // высота столешницы
const CUP_H = 0.12; const R0 = 0.031; const R1 = 0.045; // бумажный стакан: низ уже верха
type Geo = THREE.BufferGeometry;
const raw = (g: Geo) => (g.index ? g.toNonIndexed() : g);
function paint(g: Geo, c: string | THREE.Color) {
  const k = new THREE.Color(c); const x = raw(g); const n = x.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  x.setAttribute('color', new THREE.BufferAttribute(a, 3)); x.deleteAttribute('uv'); return x;
}
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Бумажный стакан: белый, с коричневой картонной манжетой и загнутым краем. */
function cupGeo() {
  const wall = lathe([[0, 0.002], [R0, 0], [R0 + (R1 - R0) * 0.98, CUP_H * 0.98], [R1 + 0.002, CUP_H], [R1 - 0.002, CUP_H + 0.002], [R0 + (R1 - R0) * 0.96 - 0.002, CUP_H * 0.96], [R0 - 0.002, 0.004], [0, 0.004]]);
  const sleeve = lathe([[R0 + (R1 - R0) * 0.3 + 0.002, CUP_H * 0.3], [R0 + (R1 - R0) * 0.72 + 0.002, CUP_H * 0.72]]);
  return mergeGeometries([paint(wall, '#f7f4ee'), paint(sleeve, '#a5743f')])!;
}
/** Крышка: тёмная, с выпуклым бортиком и прорезью-носиком. Точки идут снизу вверх: иначе поверхность вывернута и сверху крышки не видно. */
function lidGeo() {
  return mergeGeometries([paint(lathe([[R1 - 0.002, 0], [R1 + 0.004, 0], [R1 + 0.003, 0.008], [R1 - 0.006, 0.016], [R1 - 0.012, 0.012], [0, 0.012]]), '#3a2a22'), paint(new THREE.BoxGeometry(0.012, 0.004, 0.006).translate(0, 0.015, R1 - 0.014), '#1c1410')])!;
}
/** Радиус стакана снаружи на высоте y, вместе с манжетой. */
const cupR = (y: number) => R0 + (R1 - R0) * THREE.MathUtils.clamp(y / CUP_H, 0, 1) + 0.002;
/** Сдвигает точки наружу, если они попали в стакан: рука касается стенки, но внутрь не заходит. */
function outside(g: Geo) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i);
    if (y < -0.012 || y > CUP_H + 0.01) continue;
    const r = Math.hypot(x, z); const min = cupR(y) + 0.003;
    if (r < min) { const a = r > 1e-4 ? Math.atan2(z, x) : Math.PI; p.setXYZ(i, Math.cos(a) * min, y, Math.sin(a) * min); }
  }
  g.computeVertexNormals();
  return g;
}
/** Палец по дуге вокруг стакана на высоте y: от ладони (слева) на угол sweep; + за стакан, − перед ним. */
function finger(y: number, sweep: number, r: number, rise = 0) {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12; const a = Math.PI + sweep * t; const h = y + rise * t; const d = cupR(h) + r + 0.001;
    return new THREE.Vector3(Math.cos(a) * d, h, Math.sin(a) * d);
  });
  const tip = pts[pts.length - 1];
  return [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, r, 10), new THREE.SphereGeometry(r, 10, 8).translate(tip.x, tip.y, tip.z)];
}
/** Левая рука держит стакан: ладонь слева, четыре пальца обхватывают его сзади, большой — спереди. */
function handGeo(skin: string, coat: string) {
  return mergeGeometries([
    paint(outside(new THREE.SphereGeometry(0.04, 28, 20).scale(0.62, 1.05, 0.85).translate(-0.058, 0.055, 0.004)), skin),
    ...[0.03, 0.048, 0.066, 0.084].flatMap((y, i) => finger(y, [2.2, 2.45, 2.5, 2.35][i], 0.0092)).map((g) => paint(g, skin)),
    ...finger(0.06, -1.35, 0.0105, 0.02).map((g) => paint(g, skin)),
    paint(outside(new THREE.CylinderGeometry(0.036, 0.05, 0.5, 20, 24).translate(0, -0.25, 0).rotateX(0.5).rotateZ(-0.35).translate(-0.082, 0.032, 0.012)), coat),
  ])!;
}
/** Кофемашина лицом к проходу (+x): корпус, тёмная панель, экран, кнопки, носик и решётка поддона. */
function machineGeo() {
  const parts: Geo[] = [];
  parts.push(paint(new RoundedBoxGeometry(0.44, 0.62, 0.42, 4, 0.03).translate(0, 0.31, 0), '#9ea4aa'));
  parts.push(paint(new RoundedBoxGeometry(0.03, 0.26, 0.34, 2, 0.01).translate(0.215, 0.48, 0), '#1b1c1f'));
  parts.push(paint(new THREE.BoxGeometry(0.2, 0.2, 0.36).translate(0.12, 0.1, 0), '#2a2b2f'));
  parts.push(paint(new THREE.BoxGeometry(0.14, 0.012, 0.2).translate(0.17, 0.012, 0), '#5b5f66'));
  for (let i = 0; i < 6; i++) parts.push(paint(new THREE.BoxGeometry(0.14, 0.004, 0.008).translate(0.17, 0.02, -0.08 + i * 0.032), '#2c2e33'));
  parts.push(paint(new THREE.CylinderGeometry(0.018, 0.012, 0.05, 14).translate(0.17, 0.31, 0), '#cfd3d8'));
  parts.push(paint(new THREE.BoxGeometry(0.09, 0.03, 0.06).translate(0.14, 0.345, 0), '#9ea4aa'));
  parts.push(paint(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 20).translate(-0.06, 0.7, 0), '#4a2c16'));
  parts.push(paint(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 20).translate(-0.06, 0.79, 0), '#1b1c1f'));
  return mergeGeometries(parts)!;
}

const screenTexture = () => canvasTexture(256, 128, (g) => {
  g.fillStyle = '#0d1a24'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#7fe0ff'; g.font = '700 34px "Rubik Variable", sans-serif'; g.textAlign = 'center'; g.fillText('ҚАҲВА', 128, 58);
  g.fillStyle = '#ffd35a'; g.font = '500 24px "Rubik Variable", sans-serif'; g.fillText('Кофе · бесплатно', 128, 98);
});
const signTexture = () => canvasTexture(512, 192, (g) => {
  g.fillStyle = '#3b2416'; g.beginPath(); g.roundRect(4, 4, 504, 184, 28); g.fill();
  g.strokeStyle = '#e2b13c'; g.lineWidth = 6; g.beginPath(); g.roundRect(16, 16, 480, 160, 20); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#ffe9c7'; g.font = '800 66px "Rubik Variable", sans-serif'; g.fillText('ҚАҲВА', 256, 96);
  g.fillStyle = '#e2b13c'; g.font = '600 34px "Rubik Variable", sans-serif'; g.fillText('Кофе · Coffee', 256, 148);
});
const steamTexture = () => canvasTexture(64, 128, (g) => {
  const q = g.createRadialGradient(32, 70, 2, 32, 70, 30); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 128);
});

const ease = (t: number) => t * t * (3 - 2 * t);
const idle = new THREE.Vector3(-0.2, -0.2, -0.46); // кофе в левой руке, внизу слева
const mouth = new THREE.Vector3(0.0, -0.075, -0.19);

export function Coffee({ layout }: { layout: Layout }) {
  const c = layout.coffee;
  const { camera } = useThree();
  const cup = useStore((s) => s.cup);
  const level = useStore((s) => s.coffee);
  const hero = useStore((s) => s.hero);
  const geo = useMemo(() => ({ cup: cupGeo(), lid: lidGeo(), machine: machineGeo(), surface: new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), stream: new THREE.CylinderGeometry(0.005, 0.004, 1, 8).translate(0, -0.5, 0) }), []);
  const tex = useMemo(() => ({ wood: girihTexture(), screen: screenTexture(), sign: signTexture(), steam: steamTexture() }), []);
  useEffect(() => () => { Object.values(geo).forEach((g) => g.dispose()); Object.values(tex).forEach((t) => t.dispose()); }, [geo, tex]);
  const arm = useMemo(() => {
    const look = heroLook(hero);
    return handGeo(look.skin, look.coat);
  }, [hero]);
  useEffect(() => () => arm.dispose(), [arm]);

  const held = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Mesh>(null);
  const coffee = useRef<THREE.Mesh>(null);
  const stream = useRef<THREE.Mesh>(null);
  const steam = useRef<THREE.Group>(null);
  const pourAt = useRef(0);
  const shown = useRef(0); // уровень кофе, плавно догоняет настоящий

  useEffect(() => { if (cup === 'pouring') pourAt.current = performance.now() / 1000; }, [cup]);

  useFrame((_, dt) => {
    if (!c) return;
    const g = held.current!; const now = performance.now() / 1000;
    const onMachine = cup === 'placed' || cup === 'pouring' || cup === 'ready';
    const inHand = cup === 'hand' || cup === 'hot' || cup === 'lid';
    g.visible = onMachine || inHand;
    const eyes = camMode.now === 'eyes';
    hand.current!.visible = inHand && eyes; // своя рука видна только глазами; со спины стакан держит фигура
    // Сколько кофе в стакане: при наливе растёт за 3 секунды, при глотке убывает плавно
    const pour = cup === 'pouring' ? THREE.MathUtils.clamp((now - pourAt.current - 0.5) / 2.9, 0, 1) : cup === 'placed' || cup === 'hand' ? 0 : level;
    shown.current += (pour - shown.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 8));
    const lv = shown.current;
    const sf = coffee.current!;
    sf.visible = lv > 0.02 && cup !== 'lid';
    const y = 0.006 + lv * (CUP_H - 0.02); const r = R0 + (R1 - R0) * (y / CUP_H) - 0.002;
    sf.position.y = y; sf.scale.setScalar(r);
    const st = stream.current!;
    st.visible = cup === 'pouring' && now - pourAt.current > 0.4 && now - pourAt.current < 3.35;
    if (st.visible) { const top = TOP + 0.285; st.position.set(0.6, top, c.z); st.scale.set(1 + Math.sin(now * 40) * 0.15, top - (TOP + y), 1); }
    if (onMachine) {
      g.position.set(0.6, TOP + 0.02, c.z); g.quaternion.identity();
    } else if (inHand && !eyes) {
      // Со спины: стакан в левой руке фигуры, на глотке рука подносит его ко рту и наклоняет к себе
      const k = sipLift();
      // Кисть обхватывает стакан сбоку: сам стакан чуть ближе к середине тела, чем кисть
      const h = player.heading;
      g.position.copy(cupHand(k)).add(new THREE.Vector3(Math.cos(h) * 0.09, 0, -Math.sin(h) * 0.09));
      g.quaternion.setFromEuler(new THREE.Euler(k * (0.9 + (1 - lv) * 0.6), player.heading, 0, 'YXZ'));
      g.translateY(-CUP_H * 0.5); // держим за середину стакана
    } else if (inHand) {
      // Глоток: рука поднимает стакан ко рту, наклоняет, держит, опускает
      const t = (now - sip.at) / SIP;
      let k = 0; let tilt = 0;
      if (t >= 0 && t < 1) {
        k = t < 0.3 ? ease(t / 0.3) : t < 0.7 ? 1 : 1 - ease((t - 0.7) / 0.3);
        tilt = k * (0.9 + (1 - lv) * 0.6); // чем меньше кофе, тем сильнее наклон
      }
      const off = idle.clone().lerp(mouth, k);
      off.y += Math.sin(now * 2.2) * 0.003 * (1 - k);
      g.position.copy(camera.localToWorld(off));
      g.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0.08 * (1 - k))));
      g.translateY(-CUP_H * 0.5); // держим за середину стакана
    }
    const sm = steam.current!;
    sm.visible = (cup === 'ready' || cup === 'hot') && lv > 0.05;
    if (sm.visible) sm.children.forEach((p, i) => { const q = (now * 0.5 + i / 3) % 1; p.position.set(Math.sin(now + i * 2) * 0.01, CUP_H + 0.02 + q * 0.12, 0); p.scale.setScalar(0.04 + q * 0.06); ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 * Math.sin(q * Math.PI); p.quaternion.copy(camera.quaternion); });
  });

  if (!c) return null;
  const z = c.z;
  return (
    <group>
      {/* Стойка: резное дерево, светлая столешница */}
      <mesh position={[0.4, TOP / 2 - 0.02, z]} castShadow receiveShadow><boxGeometry args={[0.66, TOP - 0.04, 1.6]} /><meshStandardMaterial map={tex.wood} roughness={0.7} /></mesh>
      <mesh position={[0.42, TOP - 0.02, z]} castShadow receiveShadow><boxGeometry args={[0.72, 0.04, 1.66]} /><meshPhysicalMaterial color="#efe7dc" roughness={0.25} clearcoat={0.6} /></mesh>
      <mesh position={[0.04, 1.85, z]} rotation-y={Math.PI / 2}><planeGeometry args={[1.1, 0.41]} /><meshStandardMaterial map={tex.sign} transparent roughness={0.6} /></mesh>
      {/* Кофемашина */}
      <group position={[0.43, TOP, z]}>
        <mesh geometry={geo.machine} castShadow><meshStandardMaterial vertexColors metalness={0.6} roughness={0.35} /></mesh>
        <mesh position={[0.232, 0.53, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.24, 0.12]} /><meshBasicMaterial map={tex.screen} /></mesh>
        {[['#e2b13c', -0.07], ['#c0131c', 0], ['#1f9a4a', 0.07]].map(([col, dz]) => <mesh key={col as string} position={[0.234, 0.42, dz as number]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.018, 0.018, 0.012, 16]} /><meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={cup === 'pouring' && col === '#c0131c' ? 1.2 : 0.25} /></mesh>)}
      </group>
      {/* Стопки стаканов и крышек */}
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} geometry={geo.cup} position={[0.44, TOP + i * 0.018, z + 0.55]}><meshStandardMaterial vertexColors roughness={0.6} /></mesh>)}
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} geometry={geo.lid} position={[0.45, TOP + i * 0.009, z - 0.55]}><meshStandardMaterial vertexColors roughness={0.4} /></mesh>)}
      {/* Стакан, с которым сейчас что-то происходит */}
      <group ref={held} visible={false}>
        <mesh geometry={geo.cup}><meshStandardMaterial vertexColors roughness={0.55} /></mesh>
        <mesh ref={coffee} geometry={geo.surface}><meshStandardMaterial color="#5a3418" roughness={0.2} emissive="#2a1408" emissiveIntensity={0.3} /></mesh>
        <mesh geometry={geo.lid} position-y={CUP_H - 0.004} visible={cup === 'lid'}><meshStandardMaterial vertexColors roughness={0.4} /></mesh>
        <mesh ref={hand} geometry={arm}><meshStandardMaterial vertexColors roughness={0.65} /></mesh>
        <group ref={steam}>{[0, 1, 2].map((i) => <mesh key={i}><planeGeometry args={[1, 2]} /><meshBasicMaterial map={tex.steam} transparent depthWrite={false} opacity={0} /></mesh>)}</group>
      </group>
      <mesh ref={stream} geometry={geo.stream} visible={false}><meshStandardMaterial color="#4a2a12" roughness={0.15} /></mesh>
    </group>
  );
}
