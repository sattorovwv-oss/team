import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { Exterior } from './Exterior';
import { Holiday } from './Holiday';
import { translate } from '../i18n';
import { type Focus, player, useStore } from '../store';
import { Decor } from './Decor';
import { Goods, Racks, Room, Signs } from './Hall';
import { type Box, type Layout, rayBox } from './layout';
import { Visitors } from './People';
import { Counters, RouteArrows, Scale } from './Props';
import { Carriers, Carry } from './Carry';
import { Coffee } from './Coffee';
import { overrun } from './trolley';

const EYE = 1.62;
const REACH = 2.7;
/** Отклонение экранного джойстика, −1…1. */
export const stick = { x: 0, y: 0 };
const keys = new Set<string>();

/** Действие клавиши E и левой кнопки: то, что сейчас под прицелом. */
export function act() {
  const s = useStore.getState();
  if (s.panel || !s.entered) return;
  if (s.focus?.kind === 'product') void s.add(s.focus.id);
  if (s.focus?.kind === 'till') s.goToTill();
  if (s.focus?.kind === 'scale') s.open({ kind: 'scale' });
  if (s.focus?.kind === 'cups' || s.focus?.kind === 'machine' || s.focus?.kind === 'lids') s.coffeeStep();
  if (s.focus?.kind === 'carts') s.takeCarrier('cart');
  if (s.focus?.kind === 'baskets') s.takeCarrier('basket');
}
export function undo() {
  const s = useStore.getState();
  if (!s.panel && s.focus?.kind === 'product') void s.putBack(s.focus.id);
}

const sameFocus = (a: Focus, b: Focus) => a?.kind === b?.kind && (a?.kind !== 'product' || a.id === (b as { id: number }).id);

function Player({ layout }: { layout: Layout }) {
  const { camera, gl } = useThree();
  const speed = useRef({ x: 0, z: 0 });
  const walked = useRef(0);
  const view = useRef({ yaw: player.yaw, pitch: player.pitch, roll: 0, bob: 0 });
  const looked = useRef(0);
  const routed = useRef(0);

  useEffect(() => {
    const el = gl.domElement;
    let drag: { x: number; y: number; moved: number; id: number } | null = null;
    const turn = (dx: number, dy: number) => {
      const { mouseSensitivity, invertY } = useStore.getState().settings;
      const k = 0.0022 * (mouseSensitivity / 100);
      player.yaw -= dx * k;
      player.pitch = THREE.MathUtils.clamp(player.pitch - dy * k * (invertY ? -1 : 1), -1.35, 1.35);
    };
    const playing = () => { const s = useStore.getState(); return s.entered && !s.panel; };
    const down = (e: PointerEvent) => {
      if (!playing()) return;
      if (document.pointerLockElement === el) {
        if (e.button === 0) act();
        if (e.button === 2) undo();
        return;
      }
      drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
    };
    const move = (e: PointerEvent) => {
      if (!playing()) { drag = null; return; }
      if (document.pointerLockElement === el) return turn(e.movementX, e.movementY);
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      const k = e.pointerType === 'touch' ? 2.2 : 1.6;
      turn(-dx * k, -dy * k);
    };
    const up = (e: PointerEvent) => {
      // Короткий клик мышью захватывает курсор; перетаскивание только поворачивает.
      if (drag && drag.moved < 6 && e.pointerType === 'mouse' && e.target === el) lockPointer(el);
      drag = null;
    };
    const lock = () => useStore.setState({ locked: document.pointerLockElement === el });
    const menu = (e: Event) => e.preventDefault();
    const kd = (e: KeyboardEvent) => { if (playing() && !(e.target instanceof HTMLInputElement)) keys.add(e.code); };
    const ku = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => keys.clear();
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.addEventListener('pointerlockchange', lock);
    el.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.removeEventListener('pointerlockchange', lock);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, [gl]);

  useFrame(({ clock }, raw) => {
    // Редкие кадры делим на короткие шаги: скорость ходьбы не должна зависеть от видеокарты.
    const time = Math.min(raw, 0.5);
    const steps = Math.ceil(time / 0.05) || 1;
    const dt = time / steps;
    const s = useStore.getState();
    if (player.teleport) {
      Object.assign(player, { pitch: 0 }, player.teleport);
      player.teleport = null;
      speed.current = { x: 0, z: 0 };
      view.current.yaw = player.yaw; view.current.pitch = player.pitch;
    }
    const active = s.entered && !s.panel;
    if (!active) keys.clear();
    const on = (...c: string[]) => (c.some((k) => keys.has(k)) ? 1 : 0);
    // Стрелки влево и вправо поворачивают взгляд, как мышь; A и D шагают вбок.
    player.yaw += (on('ArrowLeft') - on('ArrowRight')) * 2.4 * time;
    let fx = on('KeyD') - on('KeyA') + (active ? stick.x : 0);
    let fz = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - (active ? stick.y : 0);
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const v = on('ShiftLeft', 'ShiftRight') ? 4.6 : 2.7;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    // Разгон мягче, чем остановка не сразу: шаг набирает скорость и чуть «докатывается»
    const k = 1 - Math.exp(-dt * (len > 0.05 ? 6 : 4.5));
    // С тележкой в руках нельзя подойти к стене ближе, чем позволяет её длина.
    const wall = (x: number, z: number) => (s.trolley ? overrun(layout, x, z, player.yaw + player.swing) : { x: 0, z: 0 });
    const deeper = (now: number, next: number) => Math.abs(next) > Math.abs(now) + 1e-6;
    for (let i = 0; i < steps; i++) {
      speed.current.x += ((fx * cos - fz * sin) * v - speed.current.x) * k;
      speed.current.z += ((-fx * sin - fz * cos) * v - speed.current.z) * k;
      const nx = player.x + speed.current.x * dt;
      const nz = player.z + speed.current.z * dt;
      const stuck = layout.blocked(player.x, player.z); // например, после перестановки полок
      const now = wall(player.x, player.z);
      if (stuck || (!layout.blocked(nx, player.z) && !deeper(now.x, wall(nx, player.z).x))) player.x = nx; else speed.current.x = 0;
      if (stuck || (!layout.blocked(player.x, nz) && !deeper(now.z, wall(player.x, nz).z))) player.z = nz; else speed.current.z = 0;
    }
    // Повернулись к стене вплотную — тележка мягко отодвигает покупателя назад.
    const push = wall(player.x, player.z);
    const soft = 1 - Math.exp(-time * 10);
    if (!layout.blocked(player.x + push.x * soft, player.z)) player.x += push.x * soft;
    if (!layout.blocked(player.x, player.z + push.z * soft)) player.z += push.z * soft;

    const moving = Math.hypot(speed.current.x, speed.current.z);
    walked.current += moving * time;
    // Покачивание как у человека: голова чуть ныряет на каждом шаге и плавно уходит влево-вправо.
    // Сила растёт и спадает постепенно, без рывка при старте и остановке.
    const vw = view.current;
    const want = s.settings.cameraShake ? Math.min(1, moving / 2.7) : 0;
    vw.bob += (want - vw.bob) * (1 - Math.exp(-time * 4));
    const step = walked.current * 2.3;
    const up = (Math.abs(Math.sin(step)) - 0.64) * 0.026 * vw.bob;
    const side = Math.sin(step) * 0.012 * vw.bob;
    // Взгляд догоняет мышь за доли секунды: поворот без рывков, но и без ощутимой задержки
    const turnK = 1 - Math.exp(-time * 22);
    vw.yaw += Math.atan2(Math.sin(player.yaw - vw.yaw), Math.cos(player.yaw - vw.yaw)) * turnK;
    vw.pitch += (player.pitch - vw.pitch) * turnK;
    // При шаге вбок камера чуть наклоняется, как голова
    const strafe = (speed.current.x * Math.cos(player.yaw) - speed.current.z * Math.sin(player.yaw)) / 4.6;
    vw.roll += (-strafe * 0.035 - vw.roll) * (1 - Math.exp(-time * 6));
    camera.position.set(player.x + Math.cos(vw.yaw) * side, EYE + up, player.z - Math.sin(vw.yaw) * side);
    camera.rotation.set(vw.pitch, vw.yaw, vw.roll + side * 0.6, 'YXZ');

    if (clock.elapsedTime - looked.current < 0.06) return;
    looked.current = clock.elapsedTime;
    const dir = camera.getWorldDirection(new THREE.Vector3());
    let focus: Focus = null;
    if (active) {
      let best = REACH;
      for (const r of layout.racks) for (const slot of r.slots) {
        const t = rayBox(camera.position, dir, slot.box);
        if (t < best) { best = t; focus = { kind: 'product', id: slot.productId }; }
      }
      const near = (x: number, z: number, d: number) => Math.hypot(player.x - x, player.z - z) < d;
      if (!focus && layout.scale && near(layout.scale.x, layout.scale.z, 1.5)) focus = { kind: 'scale' };
      const cf = layout.coffee;
      if (!focus && cf) {
        const look = (b: Box) => rayBox(camera.position, dir, b) < 2.2;
        if (s.cup === 'none' && look(cf.cups)) focus = { kind: 'cups' };
        else if ((s.cup === 'hand' || s.cup === 'placed' || s.cup === 'pouring' || s.cup === 'ready') && look(cf.machine)) focus = { kind: 'machine' };
        else if (s.cup === 'hot' && look(cf.lids)) focus = { kind: 'lids' };
      }
      const c = layout.carriers;
      // Стойку видно, только если смотришь в её сторону: иначе подсказка мешала бы у кофе
      const facing = (x: number, z: number) => dir.x * (x - 0.4 - player.x) + dir.z * (z - player.z) > 0.2 * Math.hypot(x - 0.4 - player.x, z - player.z);
      if (!focus && c && s.carry !== 'cart' && near(c.cart.x, c.cart.z, 1.2) && facing(c.cart.x, c.cart.z)) focus = { kind: 'carts' };
      if (!focus && c && s.carry !== 'basket' && near(c.basket.x, c.basket.z, 0.9) && facing(c.basket.x, c.basket.z)) focus = { kind: 'baskets' };
      if (!focus && layout.counters.some((c) => near(c.x, Math.min(c.z + c.len / 2, Math.max(c.z - c.len / 2, player.z)), 1.5))) focus = { kind: 'till' };
    }
    const zone = layout.zoneAt(player)?.id ?? null;
    if (!sameFocus(focus, s.focus) || zone !== s.zone) useStore.setState({ focus, zone });

    if (s.route && clock.elapsedTime - routed.current > 0.3) {
      routed.current = clock.elapsedTime;
      const { goal, name } = s.route;
      if (Math.hypot(goal.x - player.x, goal.z - player.z) < 1) {
        useStore.setState({ route: null });
        s.toast(translate(s.lang, 'arrived', name));
      } else if (moving > 0.2) {
        const points = layout.path(player, goal);
        if (points.length) useStore.setState({ route: { goal, name, points } });
      }
    }
  });
  return null;
}

/**
 * Окружение для отражений: тёмный тёплый зал с полосами ламп под потолком и золотистыми огоньками.
 * Его отражают глянцевая плитка, шары и металл — блики совпадают с тем, что висит над головой.
 */
function hallEnvironment() {
  const env = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(40, 3.5, 28), new THREE.MeshBasicMaterial({ color: '#3b2a1f', side: THREE.BackSide }));
  box.position.y = 1.75; env.add(box);
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9, 8.4) });
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.4, 2.2) });
  const stripGeo = new THREE.BoxGeometry(0.2, 0.05, 2.6);
  const dot = new THREE.SphereGeometry(0.05, 6, 4);
  for (let x = -18; x <= 18; x += 4.25) for (let z = -12; z <= 12; z += 4.7) { const m = new THREE.Mesh(stripGeo, strip); m.position.set(x, 3.4, z); env.add(m); }
  for (let x = -19; x <= 19; x += 0.5) for (const z of [-13.8, 13.8]) { const m = new THREE.Mesh(dot, warm); m.position.set(x, 3.2 + Math.sin(x * 2) * 0.1, z); env.add(m); }
  for (let z = -13; z <= 13; z += 0.5) for (const x of [-19.8, 19.8]) { const m = new THREE.Mesh(dot, warm); m.position.set(x, 3.2 + Math.sin(z * 2) * 0.1, z); env.add(m); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), new THREE.MeshBasicMaterial({ color: '#8a6a52' }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; env.add(floor);
  return env;
}

/** Отражения для плитки, металла и пластика. */
function Reflections() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = hallEnvironment();
    const env = pmrem.fromScene(room, 0.02);
    room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    scene.environment = env.texture;
    scene.environmentIntensity = 0.6;
    // Плитке — своё, более сильное отражение: она полированная
    const floor = scene.getObjectByName('floor') as THREE.Mesh | undefined;
    const fm = floor?.material as THREE.MeshPhysicalMaterial | undefined;
    if (fm) { fm.envMap = env.texture; fm.envMapIntensity = 0.9; fm.needsUpdate = true; }
    return () => { scene.environment = null; env.dispose(); pmrem.dispose(); };
  }, [gl, scene]);
  return null;
}

/**
 * Основной свет почти отвесно сверху, как от потолочных ламп. Под таким углом его блик на глянцевой плитке
 * оказывается под ногами, а не пятном посреди кадра. Цель света добавлена в сцену, иначе её матрица не обновится.
 */
function KeyLight({ layout, q }: { layout: Layout; q: string }) {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={[layout.width / 2, 0, layout.height / 2]} />
      <directionalLight
        target={target} position={[layout.width / 2 + 1.5, 18, layout.height / 2 + 2.5]} intensity={1.75} color="#ffe4c2" castShadow={q !== 'low'}
        shadow-mapSize={q === 'high' ? [4096, 4096] : [2048, 2048]} shadow-camera-left={-23} shadow-camera-right={23} shadow-camera-top={17} shadow-camera-bottom={-17} shadow-camera-far={60} shadow-bias={-0.0006} shadow-normalBias={0.03}
      />
    </>
  );
}

/** Свечение огоньков (bloom) и лёгкая виньетка. Работают во встроенном конвейере рендерера, без EffectComposer. */
function Effects() {
  const { gl, size } = useThree();
  useEffect(() => {
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.35, 0.25, 1.6);
    const vignette = new ShaderPass(VignetteShader);
    vignette.uniforms.offset.value = 0.9;
    vignette.uniforms.darkness.value = 1.05;
    gl.setEffects([bloom, vignette]);
    return () => { gl.setEffects(null as unknown as []); bloom.dispose(); vignette.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);
  return null;
}

/** Зал неподвижен, поэтому тени считаем один раз и после смены товара, а не каждый кадр. */
function StaticShadows() {
  const gl = useThree((s) => s.gl);
  const layout = useStore((s) => s.layout);
  const products = useStore((s) => s.products);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, layout, products]);
  return null;
}

/** Кадров мало — снижаем разрешение 3D-картинки (интерфейс поверх остаётся чётким), стало свободнее — возвращаем. */
function AdaptiveResolution() {
  const get = useThree((s) => s.get);
  const seen = useRef({ time: 0, frames: 0 });
  useFrame((_, dt) => {
    const s = seen.current;
    s.time += dt;
    s.frames++;
    if (s.time < 2) return;
    const fps = s.frames / s.time;
    const { viewport: { dpr, initialDpr }, setDpr } = get();
    if (fps < 25 && dpr > initialDpr * 0.6) setDpr(Math.max(initialDpr * 0.6, dpr * 0.8));
    if (fps > 50 && dpr < initialDpr) setDpr(Math.min(initialDpr, dpr * 1.25));
    s.time = s.frames = 0;
  });
  return null;
}

export function lockPointer(el: Element | null) {
  // Захват может быть запрещён (iframe, автотесты) — тогда остаётся поворот перетаскиванием.
  const p = (el as HTMLElement | null)?.requestPointerLock?.() as Promise<void> | undefined;
  p?.catch?.(() => {});
}

/**
 * Следит за плавностью: если кадры идут медленно, уменьшает чёткость картинки, пока ход снова не станет ровным;
 * когда запас появляется, понемногу возвращает. Решение принимается раз в две секунды, чтобы не мигало.
 */
function Smoothness({ scale, onScale }: { scale: number; onScale: (v: number) => void }) {
  const acc = useRef({ t: 0, n: 0, calm: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    if (dt > 0.5) return; // вкладка была скрыта
    a.t += dt; a.n++;
    if (a.t < 2) return;
    const ms = (a.t / a.n) * 1000;
    a.t = 0; a.n = 0;
    if (ms > 24 && scale > 0.55) { a.calm = 0; onScale(Math.max(0.55, +(scale - 0.15).toFixed(2))); }
    else if (ms < 14 && scale < 1 && ++a.calm >= 3) { a.calm = 0; onScale(Math.min(1, +(scale + 0.1).toFixed(2))); }
  });
  return null;
}

export default memo(function Store3D() {
  const layout = useStore((s) => s.layout)!;
  const map = useStore((s) => s.map)!;
  const lang = useStore((s) => s.lang);
  const q = useStore((s) => s.settings.graphicsQuality);
  const [scale, setScale] = useState(1);
  const top = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1 : q === 'medium' ? 1.5 : 2);
  return (
    <Canvas
      key={q}
      id="view"
      shadows={q === 'low' ? false : 'percentage'}
      dpr={Math.max(0.6, top * scale)}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance', outputBufferType: q === 'low' ? THREE.UnsignedByteType : THREE.HalfFloatType }}
      camera={{ fov: 62, near: 0.05, far: 80 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.95; }}
    >
      <color attach="background" args={['#1c2740']} />
      <Smoothness scale={scale} onScale={setScale} />
      <hemisphereLight args={['#ffe8cc', '#7a5640', 1.3]} />
      <KeyLight layout={layout} q={q} />
      {/* Player первым: тележка берёт уже обновлённую позицию */}
      <Player layout={layout} />
      <Reflections />
      {q !== 'low' && <Effects />}
      <AdaptiveResolution />
      {q !== 'low' && <StaticShadows />}
      <Room layout={layout} />
      <Racks racks={layout.racks} />
      <Goods layout={layout} lang={lang} quality={q} />
      <Signs layout={layout} sections={map.sections} lang={lang} />
      <Decor layout={layout} />
      <Holiday layout={layout} quality={q} />
      <Exterior layout={layout} />
      <Counters layout={layout} />
      {layout.scale && <Scale at={layout.scale} />}
      <Carry layout={layout} />
      <Carriers layout={layout} />
      <Coffee layout={layout} />
      <Visitors />
      <RouteArrows />
    </Canvas>
  );
});
