import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { walkers } from '../presence';
import { doorSound } from '../sound';
import { player, useStore } from '../store';
import { DOOR_W, entranceX, type Layout } from './layout';

/** Датчик над входом: ближе NEAR метров двери открываются, дальше FAR — закрываются. Разница нужна, чтобы створки не дёргались на границе. */
const NEAR = 3.6;
const FAR = 4.2;
const OPENING = 0.55; // секунд на открытие
const CLOSING = 0.95; // закрываются спокойнее
const LEAF = DOOR_W / 2;
const TOP = 3.0;

/** Нужно ли держать двери открытыми: рядом покупатель (свой или другой) или в проёме стоит оставленная тележка. */
export function wantsOpen(x: number, z: number, open: boolean, people: Iterable<{ x: number; z: number }>, left: { x: number; z: number } | null) {
  const reach = open ? FAR : NEAR;
  for (const p of people) if (Math.hypot(p.x - x, p.z - z) < reach) return true;
  return !!left && Math.abs(left.x - x) < DOOR_W / 2 + 0.5 && Math.abs(left.z - z) < 1;
}

function* everyone() {
  yield player;
  yield* walkers.values();
}

/** Раздвижные двери входа: сами открываются, когда кто-то подходит, и закрываются, когда все отошли. */
export function Entry({ layout }: { layout: Layout }) {
  const x = entranceX(layout.entrance ? [layout.entrance] : [], layout.width);
  const z = layout.height - 0.12;
  const leaves = useRef<(THREE.Group | null)[]>([]);
  const state = useRef({ open: false, at: 0 }); // at: 0 — закрыто, 1 — открыто
  const frame = useMemo(() => {
    const bar = (w: number, h: number, bx: number, y: number) => new THREE.BoxGeometry(w, h, 0.05).translate(bx, y, 0);
    const e = LEAF / 2 - 0.025;
    return mergeGeometries([bar(0.05, TOP, -e, TOP / 2), bar(0.05, TOP, e, TOP / 2), bar(LEAF, 0.08, 0, 0.05), bar(LEAF, 0.06, 0, TOP)])!;
  }, []);
  useEffect(() => () => frame.dispose(), [frame]);

  useFrame((_, dt) => {
    const d = state.current;
    const s = useStore.getState();
    const open = wantsOpen(x, z, d.open, everyone(), s.left);
    if (open !== d.open) {
      d.open = open;
      if (s.entered && Math.hypot(player.x - x, player.z - z) < 8) doorSound(open, s.settings);
    }
    const step = Math.min(dt, 0.1) / (open ? OPENING : CLOSING);
    d.at = THREE.MathUtils.clamp(d.at + (open ? step : -step), 0, 1);
    const shift = LEAF / 2 + THREE.MathUtils.smoothstep(d.at, 0, 1) * LEAF;
    leaves.current.forEach((g, i) => { if (g) g.position.x = x + (i ? 1 : -1) * shift; });
  });

  return [0, 1].map((i) => (
    <group key={i} ref={(g) => { leaves.current[i] = g; }} position={[x + (i ? 1 : -1) * (LEAF / 2), 0, z]}>
      <mesh geometry={frame}><meshStandardMaterial color="#1f2124" metalness={1} roughness={0.35} /></mesh>
      <mesh position-y={TOP / 2}><planeGeometry args={[LEAF - 0.1, TOP - 0.1]} /><meshPhysicalMaterial color="#cfe3ea" roughness={0.04} transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      {/* Полоса на стекле: закрытую дверь видно издалека */}
      <mesh position-y={1.15}><boxGeometry args={[LEAF - 0.1, 0.07, 0.012]} /><meshStandardMaterial color="#d8232a" roughness={0.6} /></mesh>
    </group>
  ));
}
