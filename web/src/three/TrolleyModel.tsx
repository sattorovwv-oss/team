import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const bar = (a: [number, number, number], b: [number, number, number], r: number) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  return new THREE.CylinderGeometry(r, r, dir.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};

function build() {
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
}
let built: ReturnType<typeof build> | null = null;

/** Тележка: корзина смотрит в −z, ручка у покупателя. Сетки общие на всех. */
export function TrolleyModel() {
  const g = (built ??= build());
  return (
    <group dispose={null}>
      <mesh geometry={g.wires}><meshStandardMaterial color="#b9bdc2" metalness={0.75} roughness={0.3} /></mesh>
      <mesh geometry={g.handle}><meshStandardMaterial color="#d8232a" roughness={0.6} /></mesh>
      <mesh geometry={g.wheels}><meshStandardMaterial color="#222" roughness={0.6} /></mesh>
    </group>
  );
}
