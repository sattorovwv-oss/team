import { useFrame } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Lang, Product, Section, Settings } from '../api/types';
import { inCart, useStore } from '../store';
import { DEPTH, DOOR_W, type Layout, type Rack, RACK_H, type Slot, TIER_H, TIER_Y, toWorld } from './layout';
import { girihTexture, signTexture, streetTexture, wallTexture, weaveTexture } from './tajik';
import { boardTexture, ceilingTexture, floorTexture, shadowTexture, tagTexture } from './textures';
import { faceOf, LEAF_TOP, leafSplit } from './doors';
import { isHidden, registerSide, type ShelfItem } from './stock';
import { rand, type Visual, visualOf } from './visuals';

export const CEILING = 3.5;
const M = THREE.Matrix4;
const NOTHING = new M().makeScale(0, 0, 0);
type Quality = Settings['graphicsQuality'];
/** Ближе скольких метров до стеллажа товар рисуется подробно. */
const DETAIL: Record<Quality, number> = { low: 0, medium: 3, high: 8 };

/** Создаёт текстуру, геометрию или материал и освобождает, когда компонент ушёл или данные сменились. */
function useOwned<T extends { dispose(): void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(make, deps);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

/** Коробка с цветом в вершинах. Такие коробки складываются в одну геометрию и рисуются за один вызов. */
function slab(w: number, h: number, d: number, x: number, y: number, z: number, color: string): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const c = new THREE.Color(color);
  const rgb = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
  return g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

/** Коробка, на которой резьба одного размера со всех сторон: tile — сторона рисунка в метрах. */
function carved(w: number, h: number, d: number, tile = 0.25) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((i < 8 ? d : w) / tile)), uv.getY(i) * (h / tile));
  return g;
}

/** Задник полки: сверху тень, снизу светлее. */
function dusk(w: number, h: number, color: string) {
  const g = new THREE.BoxGeometry(w, h, 0.004);
  const c = new THREE.Color(color);
  const p = g.attributes.position;
  const rgb = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.clone().multiplyScalar(p.getY(i) > 0 ? 0.38 : 1.2).toArray(rgb, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

export function Room({ layout }: { layout: Layout }) {
  const { width: w, height: h } = layout;
  const floor = useOwned(() => floorTexture(w, h), [w, h]);
  const ceiling = useOwned(() => ceilingTexture(w, h), [w, h]);
  const wall = useOwned(wallTexture, []);
  const street = useOwned(streetTexture, []);
  const lights = useRef<THREE.InstancedMesh>(null);
  const strips = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = 3; x < w; x += 4.25) for (let z = 2.2; z < h; z += 4.7) out.push([x, z]);
    return out;
  }, [w, h]);
  useLayoutEffect(() => {
    strips.forEach(([x, z], i) => lights.current!.setMatrixAt(i, new M().makeTranslation(x, CEILING - 0.14, z)));
    lights.current!.instanceMatrix.needsUpdate = true;
    lights.current!.computeBoundingSphere();
  }, [strips]);
  const door = layout.entrance ? layout.entrance.x + layout.entrance.width / 2 : w / 2;
  const frame = useOwned(() => mergeGeometries([
    // стойки витрины, кроме проёма дверей; нижняя перекладина тоже прерывается в проёме
    ...Array.from({ length: Math.round(w / 2) + 1 }, (_, i) => i * 2).filter((x) => Math.abs(x - door) > DOOR_W / 2 + 0.15).map((x) => slab(0.09, CEILING, 0.09, x, CEILING / 2, h, '#2b2d31')),
    ...[door - DOOR_W / 2 - 0.05, door + DOOR_W / 2 + 0.05].map((x) => slab(0.12, 3.1, 0.16, x, 1.55, h, '#1f2124')),
    slab(DOOR_W + 0.2, 0.16, 0.16, door, 3.12, h, '#1f2124'),
    ...[[(door - DOOR_W / 2 - 0.1) / 2, door - DOOR_W / 2 - 0.1], [(door + DOOR_W / 2 + 0.1 + w) / 2, w - door - DOOR_W / 2 - 0.1]].map(([x, len]) => slab(len, 0.12, 0.1, x, 0.06, h, '#2b2d31')),
    ...[2.5, CEILING - 0.08].map((y) => slab(w, 0.12, 0.1, w / 2, y, h, '#2b2d31')),
    // открытые створки: стекло в тёмной раме уехало в стороны
    ...[-1, 1].flatMap((q) => [slab(0.05, 3.0, 0.05, door + q * (DOOR_W / 2 + 0.62), 1.5, h - 0.12, '#1f2124'), slab(1.2, 0.06, 0.05, door + q * (DOOR_W / 2 + 0.6), 0.03, h - 0.12, '#1f2124'), slab(1.2, 0.06, 0.05, door + q * (DOOR_W / 2 + 0.6), 3.0, h - 0.12, '#1f2124')]),
  ])!, [w, h, door]);

  return (
    <group>
      <mesh name="floor" rotation-x={-Math.PI / 2} position={[w / 2, 0, h / 2]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshPhysicalMaterial map={floor} roughness={0.32} metalness={0} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[w / 2, CEILING, h / 2]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={ceiling} color="#ffffff" />
      </mesh>
      {([[w / 2, 0, 0, w], [0, h / 2, Math.PI / 2, h], [w, h / 2, -Math.PI / 2, h]] as const).map(([x, z, r, len], i) => (
        <mesh key={i} position={[x, CEILING / 2, z]} rotation-y={r}>
          <planeGeometry args={[len, CEILING]} />
          <meshStandardMaterial map={wall} roughness={0.9} />
        </mesh>
      ))}
      <instancedMesh ref={lights} args={[undefined, undefined, strips.length]}>
        <boxGeometry args={[0.16, 0.06, 2.6]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      {/* Фасад: улица за стеклом, стойки, дверь */}
      <mesh position={[w / 2 - 15, 5, h + 16]} rotation-y={Math.PI}>
        <planeGeometry args={[w + 40, 14]} />
        <meshBasicMaterial map={street} />
      </mesh>
      <mesh geometry={frame}><meshStandardMaterial vertexColors metalness={1} roughness={0.35} /></mesh>
      {/* Стекло витрины: тонкое, почти прозрачное, с отражением огней */}
      {[[(door - DOOR_W / 2) / 2, door - DOOR_W / 2], [(door + DOOR_W / 2 + w) / 2, w - door - DOOR_W / 2]].map(([x, len], i) => (
        <mesh key={i} position={[x, CEILING / 2, h - 0.01]}><planeGeometry args={[len, CEILING]} /><meshPhysicalMaterial color="#cfe3ea" roughness={0.04} metalness={0} transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      ))}
      {[-1, 1].map((q) => <mesh key={q} position={[door + q * (DOOR_W / 2 + 0.6), 1.52, h - 0.12]}><planeGeometry args={[1.18, 2.95]} /><meshPhysicalMaterial color="#cfe3ea" roughness={0.04} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
      <mesh position={[door, 0.012, h - 0.75]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshStandardMaterial color="#242424" roughness={1} />
      </mesh>
    </group>
  );
}

const STYLE = {
  gondola: { frame: '#2f3034', board: '#4a4b51', back: '#3b3c41' },
  fridge: { frame: '#e8ecee', board: '#f4f7f8', back: '#cfe0e8' },
  cooler: { frame: '#2b2e33', board: '#eef3f6', back: '#d6e7f0' },
  wood: { frame: '#7a4e2c', board: '#95653c', back: '#664229' },
  produce: { frame: '#34302d', board: '#9a6238', back: '#b98450' },
};

/** Вся мебель зала в пяти геометриях, по одной на материал: вместо сотен вызовов отрисовки — пять. */
function furniture(racks: Rack[]) {
  const sets = { solid: [], back: [], crate: [], weave: [], shade: [], lamp: [] } as Record<'solid' | 'back' | 'crate' | 'weave' | 'shade' | 'lamp', THREE.BufferGeometry[]>;
  for (const r of racks) {
    const { frame, board, back } = STYLE[r.style];
    const { len, depth: d } = r;
    const at = new M().makeRotationY(r.turned ? Math.PI / 2 : 0).setPosition(r.x, 0, r.z);
    const put = (set: keyof typeof sets, g: THREE.BufferGeometry) => sets[set].push(g.applyMatrix4(at));
    put('shade', new THREE.PlaneGeometry(len * 1.42 + 0.3, d * 1.75).rotateX(-Math.PI / 2).translate(0, 0.006, 0));
    put('solid', slab(len, 0.12, d, 0, 0.06, 0, frame));
    if (r.style === 'produce') {
      put('crate', carved(len, 0.5, d * 0.86, 0.5).translate(0, 0.36, 0));
      put('solid', slab(len, 0.42, 0.07, 0, 0.86, 0, back));
      for (const s of [1, -1]) {
        put('solid', slab(len, 0.04, d * 0.56, 0, 0, 0, '#4b2f1a').rotateX(s * 0.5).translate(0, 0.8, s * d * 0.26));
        put('solid', slab(len + 0.04, 0.17, 0.05, 0, 0.68, s * (d / 2), board));
      }
      for (const s of r.slots.filter((q) => q.side === 1).slice(1)) put('solid', slab(0.03, 0.3, d * 0.2, s.from, 0.83, 0, back));
      // Плетёный лоток под каждый товар
      for (const s of r.slots) {
        const w = s.to - s.from - 0.025; const mid = (s.from + s.to) / 2;
        const lay = (g: THREE.BufferGeometry) => put('weave', g.rotateX(s.side * 0.5).translate(mid, 0.825, s.side * d * 0.26));
        for (const q of [-1, 1]) { lay(carved(w, 0.12, 0.018, 0.34).translate(0, 0.04, q * d * 0.262)); lay(carved(0.018, 0.12, d * 0.53, 0.34).translate(q * (w / 2 - 0.009), 0.04, 0)); }
      }
      continue;
    }
    const cold = r.style === 'fridge' || r.style === 'cooler';
    put(cold ? 'back' : 'solid', slab(len, RACK_H, 0.05, 0, RACK_H / 2, 0, back));
    // Под каждой полкой темнее: свет сверху туда не достаёт
    if (!cold) for (const s of [1, -1]) for (const y of TIER_Y) put('solid', dusk(len - 0.1, TIER_H - 0.03, back).rotateY(s === 1 ? 0 : Math.PI).translate(0, y + TIER_H / 2, s * 0.028));
    if (r.style === 'wood') {
      put('crate', carved(len, 0.22, d * 0.2).translate(0, RACK_H + 0.12, 0));
    }
    put('solid', slab(len, 0.05, d * (cold ? 1 : 0.5), 0, RACK_H, 0, frame));
    for (const s of [1, -1]) {
      put('solid', slab(0.05, RACK_H, d, s * (len / 2 - 0.025), RACK_H / 2, 0, frame));
      // белая кромка под ценники
      for (const y of TIER_Y) put('solid', slab(len, 0.07, 0.012, 0, y - 0.03, s * (d * 0.49 + 0.006), cold ? '#ffffff' : r.style === 'wood' ? '#a77a4e' : '#a9a7a3'));
      if (cold) put('lamp', new THREE.BoxGeometry(len - 0.12, 0.03, 0.03).translate(0, RACK_H - 0.05, s * (d / 2 - 0.05)));
    }
    for (const y of TIER_Y) put('solid', slab(len, 0.025, d * 0.98, 0, y - 0.008, 0, board));
    if (r.style === 'cooler') {
      const { span, n, step } = leafSplit(len);
      for (const s of [1, -1]) {
        // светодиодные стойки между дверцами и короб над ними
        for (let k = 1; k < n; k++) put('lamp', new THREE.BoxGeometry(0.014, RACK_H - 0.3, 0.014).translate(-span / 2 + k * step, RACK_H / 2, s * (d / 2 - 0.012)));
        put('solid', slab(len, 0.2, 0.075, 0, LEAF_TOP + 0.1, s * faceOf(r), frame));
      }
    }
  }
  const merge = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list) : undefined);
  return { solid: merge(sets.solid), back: merge(sets.back), crate: merge(sets.crate), shade: merge(sets.shade), lamp: merge(sets.lamp), weave: merge(sets.weave) };
}

export const Racks = memo(function Racks({ racks }: { racks: Rack[] }) {
  const shade = useOwned(shadowTexture, []);
  const crate = useOwned(girihTexture, []);
  const weave = useOwned(weaveTexture, []);
  const g = useMemo(() => furniture(racks), [racks]);
  useEffect(() => () => Object.values(g).forEach((x) => x?.dispose()), [g]);
  return (
    <>
      {g.shade && <mesh geometry={g.shade}><meshBasicMaterial map={shade} transparent depthWrite={false} /></mesh>}
      {g.solid && <mesh geometry={g.solid} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} /></mesh>}
      {g.back && <mesh geometry={g.back} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.75} emissive="#bfe6ff" emissiveIntensity={0.22} /></mesh>}
      {g.crate && <mesh geometry={g.crate} castShadow receiveShadow><meshStandardMaterial map={crate} roughness={0.85} /></mesh>}
      {g.weave && <mesh geometry={g.weave} castShadow receiveShadow><meshStandardMaterial map={weave} roughness={0.85} /></mesh>}
      {g.lamp && <mesh geometry={g.lamp}><meshBasicMaterial color="#f2fbff" toneMapped={false} /></mesh>}
    </>
  );
});

const BOARD = mergeGeometries([0, Math.PI].map((r) => new THREE.PlaneGeometry(1.95, 0.57).translate(0, 0, 0.012).rotateY(r)))!;

export const Signs = memo(function Signs({ layout, sections, lang }: { layout: Layout; sections: Section[]; lang: Lang }) {
  const list = useMemo(() => sections.filter((s) => s.type !== 'entrance').map((s) => {
    const turned = !!layout.racks.find((q) => q.section.id === s.id)?.turned;
    const size = s.type === 'scale' ? 0.6 : 1;
    return { section: s, at: new M().compose(new THREE.Vector3(s.x + s.width / 2, 2.72, s.y + s.height / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turned ? Math.PI / 2 : 0, 0)), new THREE.Vector3().setScalar(size)) };
  }), [layout, sections]);
  const rods = useMemo(() => (list.length ? mergeGeometries(list.flatMap(({ at }) => [-0.7, 0.7].map((x) => new THREE.CylinderGeometry(0.008, 0.008, 0.52, 6).translate(x, 0.52, 0).applyMatrix4(at)))) : undefined), [list]);
  useEffect(() => () => rods?.dispose(), [rods]);
  return (
    <>
      {rods && <mesh geometry={rods}><meshBasicMaterial color="#888" /></mesh>}
      {list.map(({ section, at }) => <Sign key={section.id} section={section} at={at} lang={lang} />)}
    </>
  );
});

function Sign({ section, at, lang }: { section: Section; at: THREE.Matrix4; lang: Lang }) {
  const map = useOwned(() => signTexture(section, lang), [section, lang]);
  return (
    <mesh geometry={BOARD} matrix={at} matrixAutoUpdate={false}>
      <meshStandardMaterial map={map} transparent alphaTest={0.4} roughness={0.6} emissive="#fff" emissiveMap={map} emissiveIntensity={0.28} />
    </mesh>
  );
}

const PRICE_TAG = new THREE.PlaneGeometry(0.24, 0.102);
const CHALK_BOARD = new THREE.PlaneGeometry(0.28, 0.2);

/** Товар на своём стеллаже. Ценник один на обе стороны. */
const Shelved = memo(function Shelved({ product, rack, slots, lang, quality }: { product: Product; rack: Rack; slots: Slot[]; lang: Lang; quality: Quality }) {
  const v = visualOf(product);
  const label = useOwned(() => (rack.style === 'produce' ? boardTexture : tagTexture)(product, lang), [rack.style, lang, product]);
  const tag = useOwned(() => new THREE.MeshStandardMaterial({ map: label, roughness: 0.7, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: label, emissiveIntensity: 0.18 }), [label]);
  const sides = useMemo(() => ([1, -1] as const).map((side) => ({ side, slots: slots.filter((s) => s.side === side) })), [slots]);
  return sides.map((s) => <Side key={s.side} {...s} product={product} v={v} rack={rack} tag={tag} quality={quality} />);
});

/** Выкладка с одной стороны стеллажа: упаковки и ценники. Полнота полки зависит от остатка. */
function Side({ product, v, rack, slots, side, tag, quality }: { product: Product; v: Visual; rack: Rack; slots: Slot[]; side: 1 | -1; tag: THREE.Material; quality: Quality }) {
  const group = useRef<THREE.Group>(null);
  const goods = useRef<THREE.InstancedMesh>(null);
  const tags = useRef<THREE.InstancedMesh>(null);
  const rich = quality !== 'low';
  const face = side === 1 ? 0 : Math.PI;

  useFrame(({ camera, gl }) => {
    const dx = camera.position.x - rack.x;
    const dz = camera.position.z - rack.z;
    const across = (rack.turned ? dx : dz) * side;
    // Дальнюю сторону закрывает спинка — не рисуем её. Низкие развалы видно и поверх, если стоять рядом.
    // Пока считаются тени, нужны обе стороны.
    group.current!.visible = across > (rack.style === 'produce' ? -3.5 : 0) || (gl.shadowMap.enabled && gl.shadowMap.needsUpdate);
    // Подробная форма — только вблизи.
    const along = Math.abs(rack.turned ? dz : dx) - rack.len / 2;
    goods.current!.geometry = across > 0 && Math.max(across, along) < DETAIL[quality] ? v.geometry : v.shelf;
  });

  const { items, labels } = useMemo(() => {
    const items: (ShelfItem & { keep: number })[] = [];
    const labels: THREE.Matrix4[] = [];
    const [w, h, d] = v.size;
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rack.turned ? Math.PI / 2 : 0, 0));
    const place = (lx: number, y: number, lz: number, rot: THREE.Euler, scale = 1) => {
      const p = toWorld(rack, lx, lz);
      return new M().compose(new THREE.Vector3(p.x, y, p.z), turn.clone().multiply(new THREE.Quaternion().setFromEuler(rot)), new THREE.Vector3().setScalar(scale));
    };
    const round = ['bottle', 'can', 'jar', 'cup', 'cake'].includes(v.kind) ? -Math.PI / 2 : 0;
    slots.forEach((slot, pi) => {
      const span = slot.to - slot.from;
      if (rack.style === 'produce') {
        const reach = DEPTH / 2 - 0.14;
        const nx = Math.max(1, Math.floor((span - 0.06) / (w * 0.95)));
        const nz = Math.max(1, Math.round(reach / (d * 0.8)));
        for (let layer = 0; layer < (rich ? 3 : 2); layer++) for (let a = 0; a < nx - (layer % 2); a++) for (let b = 0; b < nz; b++) {
          const k = pi * 977 + layer * 401 + a * 31 + b * 7;
          const t = (b + 0.5) / nz;
          const lx = slot.from + 0.03 + ((a + 0.5 + (layer % 2) / 2) * (span - 0.06)) / nx + (rand(k) - 0.5) * w * 0.25;
          const y = 0.96 - t * 0.2 + layer * h * 0.6 + (rand(k + 1) - 0.5) * 0.012;
          items.push({ m: place(lx, y, side * (0.08 + t * reach), new THREE.Euler((rand(k + 2) - 0.5) * 0.5, v.kind === 'produce' && w > 0.2 ? face + (rand(k + 3) - 0.5) * 0.8 : rand(k + 3) * 6.3, (rand(k + 4) - 0.5) * 0.5), 0.94 + rand(k + 5) * 0.14), col: '', order: 0, keep: layer * 0.45 + t * 0.2 + rand(k + 6) * 0.3 });
        }
        labels.push(place((slot.from + slot.to) / 2, 1.3, side * 0.045, new THREE.Euler(side * -0.08, face, 0)));
        return;
      }
      const pitch = w * 1.05;
      const nx = Math.max(1, Math.floor((span - 0.02) / pitch));
      const nz = rich ? Math.max(1, Math.min(2, Math.floor((rack.depth / 2 - 0.06) / (d * 1.05)))) : 1;
      const flat = v.kind === 'tray' || v.kind === 'eggs';
      const ny = v.stack || (flat ? 1 : Math.max(1, Math.min(3, Math.floor((TIER_H - 0.06) / h))));
      const left = slot.from + (span - nx * pitch) / 2;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) for (let c = 0; c < ny; c++) {
        const k = pi * 977 + a * 31 + b * 7 + c * 3;
        const lz = side * (rack.depth / 2 - 0.035 - d / 2 - b * d * 1.05);
        items.push({ m: place(left + (a + 0.5) * pitch, slot.box.y0 + 0.006 + c * h, lz, new THREE.Euler(0, face + round + (rand(k) - 0.5) * 0.09, 0)), col: `${pi}|${a}`, order: b * 10 - c, keep: rand(pi * 977 + a * 31) * 0.55 + c * 0.22 + b * 0.2 });
      }
      const nt = Math.max(1, Math.round(span / 1.25));
      for (let i = 0; i < nt; i++) {
        labels.push(place(slot.from + ((i + 0.5) * span) / nt, slot.box.y0 - 0.034, side * (rack.depth / 2 + 0.012), new THREE.Euler(side === 1 ? -0.12 : 0.12, face, 0)));
      }
    });
    items.sort((a, b) => a.keep - b.keep);
    return { items, labels };
  }, [rack, slots, side, face, v, rich]);

  // Полка «полная», пока остаток заметно выше minStock; при нуле — пустая.
  const fill = product.stock <= 0 ? 0 : Math.min(1, 0.12 + product.stock / Math.max(1, (product.minStock ?? 20) * 1.6));
  const shown = Math.min(items.length, Math.max(product.stock > 0 ? 1 : 0, Math.ceil(items.length * fill)), v.kind === 'produce' ? items.length : Math.max(0, Math.floor(product.stock)) * slots.length);

  // Взятые штуки на полке не рисуем: на их месте пусто.
  const key = `${rack.id}|${side}|${product.id}`;
  const gone = useStore((s) => product.stock - inCart(s, product.id) <= 0);
  useLayoutEffect(() => registerSide({
    key, productId: product.id, items, size: v.size, heap: rack.style === 'produce', shown,
    redraw: (i) => { goods.current!.setMatrixAt(i, isHidden(key, i) ? NOTHING : items[i].m); goods.current!.instanceMatrix.needsUpdate = true; },
  }), [key, product.id, items, v, rack, shown]);

  useLayoutEffect(() => {
    const mesh = goods.current!;
    const color = new THREE.Color();
    items.forEach(({ m }, i) => {
      mesh.setMatrixAt(i, isHidden(key, i) ? NOTHING : m);
      if (v.tinted) mesh.setColorAt(i, color.setHSL(0, 0, 0.82 + rand(i) * 0.18));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.count = items.length;
    mesh.computeBoundingSphere();
    labels.forEach((m, i) => tags.current!.setMatrixAt(i, m));
    tags.current!.instanceMatrix.needsUpdate = true;
    tags.current!.computeBoundingSphere();
  }, [items, labels, v, key]);
  useLayoutEffect(() => { goods.current!.count = gone ? 0 : shown; }, [shown, items, gone]);

  return (
    <group ref={group}>
      {/* Геометрия и материал — не в args: иначе при новой цене меш создаётся заново и теряет расстановку. */}
      <instancedMesh key={`g${items.length}`} ref={goods} args={[undefined, undefined, items.length]} geometry={v.shelf} material={v.material} castShadow receiveShadow />
      <instancedMesh key={`t${labels.length}`} ref={tags} args={[undefined, undefined, labels.length]} geometry={rack.style === 'produce' ? CHALK_BOARD : PRICE_TAG} material={tag} />
    </group>
  );
}

export function Goods({ layout, lang, quality }: { layout: Layout; lang: Lang; quality: Quality }) {
  const products = useStore((s) => s.products);
  const places = useMemo(() => layout.racks.flatMap((rack) =>
    [...new Set(rack.slots.map((s) => s.productId))].map((id) => ({ id, rack, slots: rack.slots.filter((s) => s.productId === id) }))), [layout]);
  return places.map(({ id, rack, slots }) => {
    const p = products.get(id);
    return p && <Shelved key={`${rack.id}|${id}`} product={p} rack={rack} slots={slots} lang={lang} quality={quality} />;
  });
}
