import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Section } from '../api/types';
import { pick } from '../i18n';
import { player } from '../store';
import { Icon } from './kit';

type Lang = Parameters<typeof pick>[0];
/** Сдвиг (px от центра окна), масштаб и поворот (рад) карты. */
interface View { x: number; y: number; k: number; a: number }
const FIT: View = { x: 0, y: 0, k: 1, a: 0 };
const K_MIN = 0.8;
const K_MAX = 7;

/** Повернуть точку на угол a. */
const rot = (x: number, y: number, a: number) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });

/**
 * Карта, которую можно двигать пальцем, сводить/разводить двумя пальцами и поворачивать.
 * Подписи отделов не масштабируются и не крутятся вместе с картой, а мелкие отделы
 * подписываются, только когда для подписи хватает места, — так названия не закрывают план.
 */
export function PlanView({ W, H, sections, lang, go, children }: {
  W: number; H: number; sections: Section[]; lang: Lang; go: (id: number) => void; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>(FIT);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Метров → пикселей, когда план целиком вписан в окно.
  const base = size.w && size.h ? Math.min(size.w / W, size.h / H) : 0;

  /** Масштаб s и поворот da вокруг точки m (px от центра окна), затем сдвиг на d. */
  const apply = (v: View, s: number, da: number, m: { x: number; y: number }, d = { x: 0, y: 0 }): View => {
    const k = Math.min(K_MAX, Math.max(K_MIN, v.k * s));
    const ss = k / v.k;
    const r = rot(v.x - m.x, v.y - m.y, da);
    return { x: m.x + r.x * ss + d.x, y: m.y + r.y * ss + d.y, k, a: v.a + da };
  };
  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };

  const down = (e: React.PointerEvent) => {
    box.current!.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, local(e));
    if (touches.current.size === 1) moved.current = 0;
  };
  const move = (e: React.PointerEvent) => {
    const all = touches.current;
    const prev = all.get(e.pointerId);
    if (!prev) return;
    const now = local(e);
    if (all.size === 1) {
      const d = { x: now.x - prev.x, y: now.y - prev.y };
      moved.current += Math.abs(d.x) + Math.abs(d.y);
      setView((v) => ({ ...v, x: v.x + d.x, y: v.y + d.y }));
    } else {
      // Два пальца: второй палец — любой другой из прижатых.
      const [, other] = [...all.entries()].find(([id]) => id !== e.pointerId)!;
      const m0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
      const m1 = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y) || 1;
      const d1 = Math.hypot(now.x - other.x, now.y - other.y) || 1;
      const a0 = Math.atan2(prev.y - other.y, prev.x - other.x);
      const a1 = Math.atan2(now.y - other.y, now.x - other.x);
      let da = a1 - a0;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      moved.current += 20;
      setView((v) => apply(v, d1 / d0, da, m0, { x: m1.x - m0.x, y: m1.y - m0.y }));
    }
    all.set(e.pointerId, now);
  };
  const up = (e: React.PointerEvent) => { touches.current.delete(e.pointerId); };
  const wheel = (e: React.WheelEvent) => setView((v) => apply(v, Math.exp(-e.deltaY * 0.0015), 0, local(e)));
  // Тянули карту — отпускание пальца не должно выбирать отдел.
  const click = (e: React.MouseEvent) => { if (moved.current > 8) { e.stopPropagation(); e.preventDefault(); } };

  useEffect(() => {
    const el = box.current!;
    const stop = (e: WheelEvent) => e.preventDefault(); // колесо масштабирует карту, а не листает окно
    el.addEventListener('wheel', stop, { passive: false });
    return () => el.removeEventListener('wheel', stop);
  }, []);

  const zoom = (s: number) => setView((v) => apply(v, s, 0, { x: 0, y: 0 }));
  const turn = (da: number) => setView((v) => apply(v, 1, da, { x: 0, y: 0 }));
  /** Поставить себя в центр, не меняя масштаб и поворот. */
  const me = () => setView((v) => {
    const p = rot((player.x - W / 2) * base * v.k, (player.z - H / 2) * base * v.k, v.a);
    return { ...v, x: -p.x, y: -p.y };
  });

  const px = base * view.k; // пикселей в метре сейчас
  return (
    <div className="planview">
      <div ref={box} className="planbox" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} onClickCapture={click}>
        {base > 0 && (
          <div className="plan" style={{ width: W * base, height: H * base, transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) rotate(${view.a}rad) scale(${view.k})` }}>
            {children}
            {sections.map((s) => {
              const room = Math.max(s.width, s.height) * px; // сколько пикселей у подписи
              if (room < 54) return null;
              return (
                <button
                  key={s.id} className="plan-label"
                  style={{ left: `${((s.x + s.width / 2) / W) * 100}%`, top: `${((s.y + s.height / 2) / H) * 100}%`, transform: `translate(-50%, -50%) rotate(${-view.a}rad) scale(${1 / view.k})`, maxWidth: Math.min(170, room) }}
                  onClick={() => go(s.id)}
                >
                  <i style={{ background: s.type === 'zone' ? s.color ?? '#999' : '#26262b' }} />{pick(lang, s.name)}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="plan-tools">
        <button onClick={() => zoom(1.4)} aria-label="+"><Icon name="plus" /></button>
        <button onClick={() => zoom(1 / 1.4)} aria-label="−"><Icon name="minus" /></button>
        <button onClick={() => turn(-Math.PI / 8)} aria-label="⟲"><Icon name="undo" /></button>
        <button onClick={() => turn(Math.PI / 8)} aria-label="⟳" className="is-mirror"><Icon name="undo" /></button>
        <button onClick={me} aria-label="me"><Icon name="pin" /></button>
        <button onClick={() => setView(FIT)} aria-label="reset" className="plan-north"><span style={{ transform: `rotate(${view.a}rad)` }}>N</span></button>
      </div>
    </div>
  );
}
