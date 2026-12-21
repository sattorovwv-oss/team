import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js';
import { Exterior } from './Exterior';
import { Holiday } from './Holiday';
import { translate } from '../i18n';
import { BOOST, type Focus, player, useStore } from '../store';
import { aimDoor, doorBlocks, toggleDoor } from './doors';
import { Coolers } from './Cooler';
import { Decor } from './Decor';
import { Goods, Racks, Room, Signs } from './Hall';
import { type Box, type Layout, rayBox } from './layout';
import { Visitors } from './People';
import { Counters, RouteArrows, Scale } from './Props';
import { Carriers, Carry, LeftCarrier } from './Carry';
import { Coffee } from './Coffee';
import { Entry } from './Entry';
import { overrun } from './trolley';
import { camMode, holdNow } from './cam';

const EYE = 1.62;
/** Поворот пальцем копится здесь и доходит до камеры плавно, за несколько кадров. */
const swipe = { yaw: 0, pitch: 0 };
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const REACH = 2.7;
/** Отклонение экранного джойстика, −1…1. */
export const stick = { x: 0, y: 0 };
const keys = new Set<string>();

/** Действие клавиши E и левой кнопки: то, что сейчас под прицелом. */
export function act() {
  const s = useStore.getState();
  if (s.panel || !s.entered) return;
  if (s.focus?.kind === 'product') void s.add(s.focus.id);
  if (s.focus?.kind === 'door') toggleDoor(s.focus.key);
  if (s.focus?.kind === 'till') s.goToTill();
  if (s.focus?.kind === 'scale') s.open({ kind: 'scale' });
  if (s.focus?.kind === 'cups' || s.focus?.kind === 'machine' || s.focus?.kind === 'lids') s.coffeeStep();
  if (s.focus?.kind === 'carts') s.takeCarrier('cart');
  if (s.focus?.kind === 'baskets') s.takeCarrier('basket');
  if (s.focus?.kind === 'left') s.pickUp();
}
/** Ходьба наклоном телефона: x — вправо, y — назад (как у джойстика), −1…1. */
export const tilt = { on: false, x: 0, y: 0 };
/** Быстрый бег, включается кнопкой на телефоне. */
export const pace = { run: false };

/*
 * Наклон считаем по направлению «вверх» (сила тяжести из акселерометра), переведённому в оси ЭКРАНА.
 * Так он одинаково работает и вертикально, и на боку (в обе стороны): вперёд — от себя, влево — левый край ниже.
 * Углы deviceorientation для этого не годятся: на боку gamma упирается в ±90° и скачет.
 */
let base: { p: number; r: number } | null = null; // «стоим на месте»: положение в момент включения
let up: { x: number; y: number; z: number } | null = null; // сглаженный вектор «вверх» в осях телефона
const screenAngle = () => {
  const a = screen.orientation?.angle ?? Number((window as { orientation?: number }).orientation ?? 0);
  return (a * Math.PI) / 180;
};
const wrap = (deg: number) => ((deg + 540) % 360) - 180;
const axis = (deg: number) => {
  const dead = 5; // мелкая дрожь рук не двигает персонажа
  const full = 22; // на столько градусов — полный ход
  const a = Math.abs(deg);
  return a < dead ? 0 : Math.sign(deg) * Math.min(1, (a - dead) / (full - dead));
};
const onMotion = (e: DeviceMotionEvent) => {
  const g = e.accelerationIncludingGravity;
  if (g?.x == null || g.y == null || g.z == null) return;
  // Сглаживаем: шаги и толчки рук не должны дёргать персонажа.
  up = up ? { x: up.x + (g.x - up.x) * 0.2, y: up.y + (g.y - up.y) * 0.2, z: up.z + (g.z - up.z) * 0.2 } : { x: g.x, y: g.y, z: g.z };
  const n = Math.hypot(up.x, up.y, up.z) || 1;
  const ux = up.x / n, uy = up.y / n, uz = up.z / n;
  // Оси телефона → оси экрана с учётом поворота экрана (0°, 90°, 270°).
  const a = screenAngle();
  const sx = ux * Math.cos(a) - uy * Math.sin(a);
  const sy = ux * Math.sin(a) + uy * Math.cos(a);
  const pitch = THREE.MathUtils.radToDeg(Math.atan2(sy, uz)); // верх экрана от себя — меньше
  const roll = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(-sx, -1, 1))); // правый край ниже — больше
  base ??= { p: pitch, r: roll };
  tilt.y = axis(wrap(pitch - base.p)); // от себя — y < 0, то есть вперёд
  tilt.x = axis(roll - base.r);
};
// Повернули телефон — новое положение снова «стоим на месте».
const onTurn = () => { base = null; up = null; tilt.x = 0; tilt.y = 0; };
export function setTilt(on: boolean) {
  tilt.on = on;
  onTurn();
  if (on) {
    window.addEventListener('devicemotion', onMotion);
    screen.orientation?.addEventListener('change', onTurn);
    window.addEventListener('orientationchange', onTurn);
  } else {
    window.removeEventListener('devicemotion', onMotion);
    screen.orientation?.removeEventListener('change', onTurn);
    window.removeEventListener('orientationchange', onTurn);
  }
}
export function undo() {
  const s = useStore.getState();
  if (!s.panel && s.focus?.kind === 'product') void s.putBack(s.focus.id);
}

const sameFocus = (a: Focus, b: Focus) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Телефон на боку: кадр низкий, и тележка с руками выглядят далёкими и мелкими.
 * Тогда показываем нижнюю часть более высокого кадра (сдвиг объектива вниз): картинка крупнее,
 * а ручка тележки и руки остаются в кадре. Вертикально — обычный кадр.
 */
const TOP = 0.29; // tg угла от взгляда до верхнего края кадра (≈16°)
const BOTTOM = 0.62; // tg угла до нижнего края (≈32°): ручка тележки видна
let framed = '';
function frame(cam: THREE.PerspectiveCamera, w: number, h: number) {
  const wide = w / h > 1.2;
  const key = `${wide}:${w}:${h}:${cam.aspect.toFixed(4)}`;
  if (key === framed) return;
  if (wide) {
    const r = (2 * BOTTOM) / (TOP + BOTTOM); // высота полного кадра в высотах экрана
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(BOTTOM));
    cam.aspect = w / (h * r);
    cam.setViewOffset(w, h * r, 0, h * (r - 1), w, h);
  } else {
    cam.fov = 62;
    cam.aspect = w / h;
    cam.clearViewOffset();
  }
  cam.updateProjectionMatrix();
  framed = `${wide}:${w}:${h}:${cam.aspect.toFixed(4)}`;
}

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
      // Камерой владеет один палец — первый, что коснулся экрана. Другие пальцы её не перехватывают.
      if (drag && e.pointerType === 'touch') return;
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
      // Палец ведёт взгляд: влево — смотрим влево, вверх — смотрим вверх (как в мобильных играх).
      if (e.pointerType === 'touch') {
        // Скачок пальца (второй палец, перехват) не должен рывком крутить камеру.
        const cx = THREE.MathUtils.clamp(dx, -60, 60);
        const cy = THREE.MathUtils.clamp(dy, -60, 60);
        const { mouseSensitivity, invertY } = useStore.getState().settings;
        const k = 0.0022 * 1.4 * (mouseSensitivity / 100);
        swipe.yaw -= cx * k;
        swipe.pitch -= cy * k * (invertY ? -1 : 1);
      }
      else turn(-dx * 1.6, -dy * 1.6);
    };
    const up = (e: PointerEvent) => {
      // Отпустили другой палец (джойстик, кнопку) — камера продолжает слушаться своего.
      if (!drag || drag.id !== e.pointerId) return;
      // Короткий клик мышью захватывает курсор; перетаскивание только поворачивает.
      if (drag.moved < 6 && e.pointerType === 'mouse' && e.target === el) lockPointer(el);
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
    window.addEventListener('pointercancel', up);
    document.addEventListener('pointerlockchange', lock);
    el.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', blur);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.removeEventListener('pointerlockchange', lock);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
    };
  }, [gl]);

  useFrame(({ clock, size }, raw) => {
    // Редкие кадры делим на короткие шаги: скорость ходьбы не должна зависеть от видеокарты.
    const time = Math.min(raw, 0.5);
    const steps = Math.ceil(time / 0.05) || 1;
    const dt = time / steps;
    const s = useStore.getState();
    if (player.teleport) {
      Object.assign(player, { pitch: 0 }, player.teleport);
      player.heading = player.yaw;
      player.teleport = null;
      speed.current = { x: 0, z: 0 };
      view.current.yaw = player.yaw; view.current.pitch = player.pitch;
    }
    const active = s.entered && !s.panel;
    if (!active) keys.clear();
    const on = (...c: string[]) => (c.some((k) => keys.has(k)) ? 1 : 0);
    // Стрелки влево и вправо поворачивают взгляд, как мышь; A и D шагают вбок.
    player.yaw += (on('ArrowLeft') - on('ArrowRight')) * 2.4 * time;
    // Наклон телефона работает как второй джойстик.
    const tx = active && tilt.on ? tilt.x : 0;
    const ty = active && tilt.on ? tilt.y : 0;
    let fx = on('KeyD') - on('KeyA') + (active ? stick.x : 0) + tx;
    let fz = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - (active ? stick.y : 0) - ty;
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const v = (on('ShiftLeft', 'ShiftRight') || pace.run ? 4.6 : 2.7) * (s.boost ? BOOST : 1);
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    // Разгон мягче, чем остановка не сразу: шаг набирает скорость и чуть «докатывается»
    const k = 1 - Math.exp(-dt * (len > 0.05 ? 6 : 4.5));
    // С тележкой в руках нельзя подойти к стене ближе, чем позволяет её длина.
    // Открытая дверца холодильника — тоже препятствие.
    const blocked = (x: number, z: number) => layout.blocked(x, z) || doorBlocks(layout, x, z);
    const wall = (x: number, z: number) => (s.trolley ? overrun(layout, x, z, player.heading + player.swing, holdNow()) : { x: 0, z: 0 });
    const deeper = (now: number, next: number) => Math.abs(next) > Math.abs(now) + 1e-6;
    for (let i = 0; i < steps; i++) {
      speed.current.x += ((fx * cos - fz * sin) * v - speed.current.x) * k;
      speed.current.z += ((-fx * sin - fz * cos) * v - speed.current.z) * k;
      const nx = player.x + speed.current.x * dt;
      const nz = player.z + speed.current.z * dt;
      const stuck = blocked(player.x, player.z); // например, после перестановки полок или дверца открылась на покупателя
      const now = wall(player.x, player.z);
      if (stuck || (!blocked(nx, player.z) && !deeper(now.x, wall(nx, player.z).x))) player.x = nx; else speed.current.x = 0;
      if (stuck || (!blocked(player.x, nz) && !deeper(now.z, wall(player.x, nz).z))) player.z = nz; else speed.current.z = 0;
    }
    // Повернулись к стене вплотную — тележка мягко отодвигает покупателя назад.
    const push = wall(player.x, player.z);
    const soft = 1 - Math.exp(-time * 10);
    if (!blocked(player.x + push.x * soft, player.z)) player.x += push.x * soft;
    if (!blocked(player.x, player.z + push.z * soft)) player.z += push.z * soft;

    const moving = Math.hypot(speed.current.x, speed.current.z);
    // Глазами покупатель с тележкой повёрнут туда, куда смотрит. Со спины — разворачивается туда, куда идёт,
    // и тележка едет вместе с ним: джойстик назад — он везёт её к камере.
    if (camMode.now === 'eyes') player.heading = player.yaw;
    else if (moving > 0.4) {
      const turn = Math.atan2(-speed.current.x, -speed.current.z) - player.heading;
      player.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-time * 8));
    }
    walked.current += moving * time;
    // Плавно догоняем поворот пальцем.
    const ease = 1 - Math.exp(-time * 12);
    player.yaw += swipe.yaw * ease; swipe.yaw -= swipe.yaw * ease;
    player.pitch = THREE.MathUtils.clamp(player.pitch + swipe.pitch * ease, -1.35, 1.35); swipe.pitch -= swipe.pitch * ease;
    if (!active) swipe.yaw = swipe.pitch = 0;
    frame(camera as THREE.PerspectiveCamera, size.width, size.height);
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
    // Глаза персонажа: от них считаем, на что он смотрит, в любом режиме камеры.
    camera.updateMatrixWorld();
    const eye = camera.position.clone();
    const dir = new THREE.Vector3(0, 0, 0.5).unproject(camera).sub(eye).normalize();
    if (camMode.now === 'back') {
      // Со спины и сверху, как в играх; у стены камера подходит ближе, чтобы не уйти за неё.
      const fx = -Math.sin(player.yaw);
      const fz = -Math.cos(player.yaw);
      let d = 4.8;
      while (d > 0.9 && blocked(player.x - fx * d, player.z - fz * d)) d -= 0.2;
      camera.position.set(player.x - fx * d, EYE + 0.95 + d * 0.12, player.z - fz * d);
      camera.lookAt(player.x + fx * 2.2, 0.95 + player.pitch * 1.2, player.z + fz * 2.2);
    }

    if (clock.elapsedTime - looked.current < 0.06) return;
    looked.current = clock.elapsedTime;
    let focus: Focus = null;
    if (active) {
      let best = REACH;
      for (const r of layout.racks) for (const slot of r.slots) {
        const t = rayBox(eye, dir, slot.box);
        if (t < best) { best = t; focus = { kind: 'product', id: slot.productId }; }
      }
      // Закрытая дверца стоит перед товаром: сначала её открывают
      const door = aimDoor(layout, eye, dir, best);
      if (door) focus = { kind: 'door', key: door.key, open: door.open };
      // Своя тележка или корзинка на полу: смотришь на неё — можно взять
      const lf = s.left;
      if (lf && s.carry === 'none') {
        const r = lf.kind === 'cart' ? 0.45 : 0.28;
        const t = rayBox(eye, dir, { x0: lf.x - r, x1: lf.x + r, y0: 0, y1: lf.kind === 'cart' ? 1.05 : 0.45, z0: lf.z - r, z1: lf.z + r });
        if (t < Math.min(best, 2.4)) focus = { kind: 'left' };
      }
      const near = (x: number, z: number, d: number) => Math.hypot(player.x - x, player.z - z) < d;
      if (!focus && layout.scale && near(layout.scale.x, layout.scale.z, 1.5)) focus = { kind: 'scale' };
      const cf = layout.coffee;
      if (!focus && cf) {
        const look = (b: Box) => rayBox(eye, dir, b) < 2.2;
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
  const top = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1 : q === 'medium' ? (TOUCH ? 1.25 : 1.5) : 2);
  return (
    <Canvas
      key={q}
      id="view"
      shadows={q === 'low' ? false : 'percentage'}
      dpr={Math.max(0.6, top * scale)}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance', outputBufferType: q === 'low' || (TOUCH && q !== 'high') ? THREE.UnsignedByteType : THREE.HalfFloatType }}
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
      {(TOUCH ? q === 'high' : q !== 'low') && <Effects />}
      <AdaptiveResolution />
      {q !== 'low' && <StaticShadows />}
      <Room layout={layout} />
      {layout.entrance && <Entry layout={layout} />}
      <Racks racks={layout.racks} />
      <Goods layout={layout} lang={lang} quality={q} />
      <Coolers layout={layout} />
      <Signs layout={layout} sections={map.sections} lang={lang} />
      <Decor layout={layout} />
      <Holiday layout={layout} quality={q} />
      <Exterior layout={layout} />
      <Counters layout={layout} />
      {layout.scale && <Scale at={layout.scale} />}
      <Carry layout={layout} />
      <LeftCarrier />
      <Carriers layout={layout} />
      <Coffee layout={layout} />
      <Visitors />
      <RouteArrows />
    </Canvas>
  );
});
