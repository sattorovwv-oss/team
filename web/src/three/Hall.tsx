import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Lang, Product, Section } from '../api/types';
import { useStore } from '../store';
import { DEPTH, type Layout, type Rack, RACK_H, type Slot, TIER_H, TIER_Y, toWorld } from './layout';
import { boardTexture, ceilingTexture, crateTexture, floorTexture, posterTexture, shadowTexture, signTexture, streetTexture, tagTexture, wallTexture } from './textures';
import { rand, visualOf } from './visuals';

export const CEILING = 3.5;
const M = THREE.Matrix4;

/** Освобождает текстуру, когда компонент ушёл или данные сменились. */
function useTexture(make: () => THREE.Texture, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useMemo(make, deps);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

export function Room({ layout }: { layout: Layout }) {
  const { width: w, height: h } = layout;
  const floor = useTexture(() => floorTexture(w, h), [w, h]);
  const ceiling = useTexture(() => ceilingTexture(w, h), [w, h]);
  const wall = useTexture(wallTexture, []);
  const street = useTexture(streetTexture, []);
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

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[w / 2, 0, h / 2]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={floor} roughness={0.55} metalness={0.04} />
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
      <mesh position={[w / 2, 1.9, h + 0.9]} rotation-y={Math.PI}>
        <planeGeometry args={[w + 6, 4.2]} />
        <meshBasicMaterial map={street} />
      </mesh>
      {Array.from({ length: Math.round(w / 2) + 1 }, (_, i) => (
        <mesh key={i} position={[i * 2, CEILING / 2, h]}>
          <boxGeometry args={[0.09, CEILING, 0.09]} />
          <meshStandardMaterial color="#34373b" />
        </mesh>
      ))}
      {[0.06, 2.5, CEILING - 0.08].map((y) => (
        <mesh key={y} position={[w / 2, y, h]}>
          <boxGeometry args={[w, 0.12, 0.1]} />
          <meshStandardMaterial color="#34373b" />
        </mesh>
      ))}
      <mesh position={[door, 0.012, h - 0.75]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.4, 1.2]} />
        <meshStandardMaterial color="#242424" roughness={1} />
      </mesh>
      <mesh position={[door, 2.7, h - 0.15]}>
        <boxGeometry args={[2.4, 0.34, 0.3]} />
        <meshStandardMaterial color="#d9d7d2" />
      </mesh>
      <Poster x={door + 4} z={h - 0.08} title={'Yangi\nuzilgan'} sub="Свежее каждый день" bg="#1f7a4c" fg="#fff" />
      <Poster x={door + 8} z={h - 0.08} title={'Super\nnarxlar'} sub="Каждую неделю" bg="#ffdf3a" fg="#b5161d" />
      <Poster x={door + 25} z={h - 0.08} title={'Har kuni\nochiqmiz'} sub="Мы открыты каждый день" bg="#d8232a" fg="#fff" />
      <Poster x={door + 30} z={h - 0.08} title={'Yangi\nuzilgan'} sub="Свежее каждый день" bg="#1f7a4c" fg="#fff" />
    </group>
  );
}

function Poster({ x, z, title, sub, bg, fg }: { x: number; z: number; title: string; sub: string; bg: string; fg: string }) {
  const map = useTexture(() => posterTexture(title, sub, bg, fg), [title]);
  return (
    <mesh position={[x, 1.6, z]} rotation-y={Math.PI}>
      <planeGeometry args={[1.05, 1.53]} />
      <meshStandardMaterial map={map} roughness={0.8} />
    </mesh>
  );
}

const STYLE = {
  gondola: { frame: '#2f3034', board: '#4a4b51', back: '#3b3c41' },
  fridge: { frame: '#e8ecee', board: '#f4f7f8', back: '#cfe0e8' },
  produce: { frame: '#34302d', board: '#8a5a3f', back: '#c19a70' },
};

const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, extra?: object) => (
  <mesh key={`${x}|${y}|${z}|${w}`} position={[x, y, z]} castShadow receiveShadow>
    <boxGeometry args={[w, h, d]} />
    <meshStandardMaterial color={color} roughness={0.75} {...extra} />
  </mesh>
);

export const Racks = memo(function Racks({ racks }: { racks: Rack[] }) {
  const shadow = useTexture(shadowTexture, []);
  const crate = useTexture(crateTexture, []);
  return racks.map((r) => {
    const c = STYLE[r.style];
    const d = r.depth;
    return (
      <group key={r.id} position={[r.x, 0, r.z]} rotation-y={r.turned ? Math.PI / 2 : 0}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
          <planeGeometry args={[r.len * 1.42 + 0.3, d * 1.75]} />
          <meshBasicMaterial map={shadow} transparent depthWrite={false} />
        </mesh>
        {r.style === 'produce' ? (
          <>
            <mesh position-y={0.36} castShadow receiveShadow>
              <boxGeometry args={[r.len, 0.5, d * 0.86]} />
              <meshStandardMaterial map={crate} roughness={0.85} />
            </mesh>
            {box(r.len, 0.12, d, 0, 0.06, 0, c.frame)}
            {[1, -1].map((s) => (
              <group key={s}>
                <mesh position={[0, 0.8, s * d * 0.26]} rotation-x={s * 0.5} receiveShadow>
                  <boxGeometry args={[r.len, 0.04, d * 0.56]} />
                  <meshStandardMaterial color="#2a2c2b" roughness={0.9} />
                </mesh>
                {box(r.len + 0.04, 0.17, 0.05, 0, 0.68, s * (d / 2), c.board)}
              </group>
            ))}
            {box(r.len, 0.42, 0.07, 0, 0.86, 0, c.back)}
            {r.slots.filter((s) => s.side === 1).map((s, i) => i > 0 && box(0.03, 0.4, d * 0.94, s.from, 0.8, 0, c.back))}
          </>
        ) : (
          <>
            {box(r.len, RACK_H, 0.05, 0, RACK_H / 2, 0, c.back, r.style === 'fridge' ? { emissive: '#bfe6ff', emissiveIntensity: 0.22 } : undefined)}
            {box(r.len, 0.12, d, 0, 0.06, 0, c.frame)}
            {TIER_Y.map((y) => box(r.len, 0.025, d * 0.98, 0, y - 0.008, 0, c.board))}
            {box(r.len, 0.05, d * (r.style === 'fridge' ? 1 : 0.5), 0, RACK_H, 0, c.frame)}
            {[-1, 1].map((s) => box(0.05, RACK_H, d, s * (r.len / 2 - 0.025), RACK_H / 2, 0, c.frame))}
            {/* белая кромка под ценники */}
            {TIER_Y.flatMap((y) => [1, -1].map((s) => box(r.len, 0.07, 0.012, 0, y - 0.03, s * (d * 0.49 + 0.006), r.style === 'fridge' ? '#ffffff' : '#c9c6c1')))}
            {r.style === 'fridge' && [1, -1].map((s) => (
              <mesh key={s} position={[0, RACK_H - 0.05, s * (d / 2 - 0.05)]}>
                <boxGeometry args={[r.len - 0.12, 0.03, 0.03]} />
                <meshBasicMaterial color="#f2fbff" toneMapped={false} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  });
});

export const Signs = memo(function Signs({ layout, sections, lang }: { layout: Layout; sections: Section[]; lang: Lang }) {
  return sections.filter((s) => s.type !== 'entrance').map((s) => {
    const r = layout.racks.find((q) => q.section.id === s.id);
    return <Sign key={s.id} section={s} lang={lang} turned={!!r?.turned} />;
  });
});

function Sign({ section: s, lang, turned }: { section: Section; lang: Lang; turned: boolean }) {
  const map = useTexture(() => signTexture(s, lang), [s, lang]);
  const small = s.type === 'scale' ? 0.6 : 1;
  return (
    <group position={[s.x + s.width / 2, 2.72, s.y + s.height / 2]} rotation-y={turned ? Math.PI / 2 : 0} scale={small}>
      {[0, Math.PI].map((r) => (
        <mesh key={r} rotation-y={r} position-z={r ? -0.012 : 0.012}>
          <planeGeometry args={[1.95, 0.57]} />
          <meshStandardMaterial map={map} transparent alphaTest={0.4} roughness={0.6} emissive="#fff" emissiveMap={map} emissiveIntensity={0.28} />
        </mesh>
      ))}
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.52, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.52]} />
          <meshBasicMaterial color="#888" />
        </mesh>
      ))}
    </group>
  );
}

/** Все выкладки одного товара: упаковки и ценники. Полнота полки зависит от остатка. */
const Shelved = memo(function Shelved({ product, places, lang, rich }: { product: Product; places: { rack: Rack; slot: Slot }[]; lang: Lang; rich: boolean }) {
  const v = visualOf(product);
  const goods = useRef<THREE.InstancedMesh>(null);
  const tags = useRef<THREE.InstancedMesh>(null);
  const produce = places[0].rack.style === 'produce';

  const { items, labels } = useMemo(() => {
    const items: { m: THREE.Matrix4; keep: number }[] = [];
    const labels: THREE.Matrix4[] = [];
    const [w, h, d] = v.size;
    const place = (rack: Rack, lx: number, y: number, lz: number, rot: THREE.Euler, scale = 1) => {
      const p = toWorld(rack, lx, lz);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rack.turned ? Math.PI / 2 : 0, 0)).multiply(new THREE.Quaternion().setFromEuler(rot));
      return new M().compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3().setScalar(scale));
    };
    const round = ['bottle', 'can', 'jar', 'cup', 'cake'].includes(v.kind) ? -Math.PI / 2 : 0;
    places.forEach(({ rack, slot }, pi) => {
      const face = slot.side === 1 ? 0 : Math.PI;
      const span = slot.to - slot.from;
      if (rack.style === 'produce') {
        const reach = DEPTH / 2 - 0.14;
        const nx = Math.max(1, Math.floor((span - 0.1) / (w * 0.95)));
        const nz = Math.max(1, Math.round(reach / (d * 0.8)));
        for (let layer = 0; layer < (rich ? 3 : 2); layer++) for (let a = 0; a < nx - (layer % 2); a++) for (let b = 0; b < nz; b++) {
          const k = pi * 977 + layer * 401 + a * 31 + b * 7;
          const t = (b + 0.5) / nz;
          const lx = slot.from + 0.05 + ((a + 0.5 + (layer % 2) / 2) * (span - 0.1)) / nx + (rand(k) - 0.5) * w * 0.25;
          const y = 0.96 - t * 0.2 + layer * h * 0.6 + (rand(k + 1) - 0.5) * 0.012;
          items.push({ m: place(rack, lx, y, slot.side * (0.08 + t * reach), new THREE.Euler((rand(k + 2) - 0.5) * 0.5, v.kind === 'produce' && w > 0.2 ? face + (rand(k + 3) - 0.5) * 0.8 : rand(k + 3) * 6.3, (rand(k + 4) - 0.5) * 0.5), 0.94 + rand(k + 5) * 0.14), keep: layer * 0.45 + t * 0.2 + rand(k + 6) * 0.3 });
        }
        labels.push(place(rack, (slot.from + slot.to) / 2, 1.3, slot.side * 0.045, new THREE.Euler(slot.side * -0.08, face, 0)));
        return;
      }
      const pitch = w * 1.07;
      const nx = Math.max(1, Math.floor((span - 0.06) / pitch));
      const nz = rich ? Math.max(1, Math.min(2, Math.floor((rack.depth / 2 - 0.06) / (d * 1.05)))) : 1;
      const flat = v.kind === 'tray' || v.kind === 'eggs';
      const ny = flat ? 1 : Math.max(1, Math.min(3, Math.floor((TIER_H - 0.06) / h)));
      const left = slot.from + (span - nx * pitch) / 2;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) for (let c = 0; c < ny; c++) {
        const k = pi * 977 + a * 31 + b * 7 + c * 3;
        const lz = slot.side * (rack.depth / 2 - 0.035 - d / 2 - b * d * 1.05);
        items.push({ m: place(rack, left + (a + 0.5) * pitch, slot.box.y0 + 0.006 + c * h, lz, new THREE.Euler(0, face + round + (rand(k) - 0.5) * 0.09, 0)), keep: rand(pi * 977 + a * 31) * 0.55 + c * 0.22 + b * 0.2 });
      }
      const nt = Math.max(1, Math.round(span / 1.25));
      for (let i = 0; i < nt; i++) {
        labels.push(place(rack, slot.from + ((i + 0.5) * span) / nt, slot.box.y0 - 0.034, slot.side * (rack.depth / 2 + 0.012), new THREE.Euler(slot.side === 1 ? -0.12 : 0.12, face, 0)));
      }
    });
    items.sort((a, b) => a.keep - b.keep);
    return { items, labels };
  }, [places, v, rich]);

  // Полка «полная», пока остаток заметно выше minStock; при нуле — пустая.
  const fill = product.stock <= 0 ? 0 : Math.min(1, 0.12 + product.stock / Math.max(1, product.minStock * 1.6));
  const shown = Math.min(items.length, Math.max(product.stock > 0 ? 1 : 0, Math.ceil(items.length * fill)), v.kind === 'produce' ? items.length : Math.max(0, Math.floor(product.stock)) * places.length);

  useLayoutEffect(() => {
    const mesh = goods.current!;
    const color = new THREE.Color();
    items.forEach(({ m }, i) => {
      mesh.setMatrixAt(i, m);
      if (v.tinted) mesh.setColorAt(i, color.setHSL(0, 0, 0.82 + rand(i) * 0.18));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.count = items.length;
    mesh.computeBoundingSphere();
    labels.forEach((m, i) => tags.current!.setMatrixAt(i, m));
    tags.current!.instanceMatrix.needsUpdate = true;
    tags.current!.computeBoundingSphere();
  }, [items, labels, v]);
  useLayoutEffect(() => { goods.current!.count = shown; }, [shown, items]);

  const label = useTexture(() => (produce ? boardTexture(product, lang) : tagTexture(product, lang)), [produce, lang, product]);
  return (
    <>
      <instancedMesh key={`g${items.length}`} ref={goods} args={[v.geometry, v.material, items.length]} castShadow receiveShadow />
      <instancedMesh key={`t${labels.length}`} ref={tags} args={[undefined, undefined, labels.length]}>
        <planeGeometry args={produce ? [0.36, 0.26] : [0.24, 0.102]} />
        <meshStandardMaterial map={label} roughness={0.7} side={THREE.DoubleSide} emissive="#fff" emissiveMap={label} emissiveIntensity={0.18} />
      </instancedMesh>
    </>
  );
});

export function Goods({ layout, lang, rich }: { layout: Layout; lang: Lang; rich: boolean }) {
  const products = useStore((s) => s.products);
  const places = useMemo(() => {
    const m = new Map<number, { rack: Rack; slot: Slot }[]>();
    for (const rack of layout.racks) for (const slot of rack.slots) m.set(slot.productId, [...(m.get(slot.productId) ?? []), { rack, slot }]);
    return m;
  }, [layout]);
  return [...places].map(([id, list]) => {
    const p = products.get(id);
    return p && <Shelved key={id} product={p} places={list} lang={lang} rich={rich} />;
  });
}
