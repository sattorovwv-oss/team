import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { Product, Unit } from '../api/types';
import { num, pick, priceUnit, qty } from '../i18n';
import { errorText, useStore, useT } from '../store';
import { thumbOf } from '../three/visuals';

const ICONS = {
  fridge: 'M6 3h12v18H6zM6 10h12M9 5.500V8M9 12.500v4',
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21',
  micOff: 'M9 9v2a3 3 0 0 0 5 2.200M15 10V6a3 3 0 0 0-5.800-1M5.500 11a6.500 6.500 0 0 0 10.500 5M18.500 11a6.500 6.500 0 0 1-.500 2.500M12 17.500V21M4 3l16 18',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  tune: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 3v2M11 3v2M14 3v2',
  basket: 'M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 13.500v3M12 13.500v3M15 13.500v3',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c.600-4 4-6 8-6s7.400 2 8 6',
  x: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  hand: 'M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 11V4.500a1.500 1.500 0 0 1 3 0V11M14 11V5.500a1.500 1.500 0 0 1 3 0V12M17 12V8.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.500a6 6 0 0 1-4.600-2.200L4.600 15a1.500 1.500 0 0 1 2.300-1.900L8 14.500',
  turn: 'M8 3h8v18H8zM11 18h2M3.500 9a9 9 0 0 1 3-4.500M2.500 6.500l1 2.700 2.700-1M20.500 15a9 9 0 0 1-3 4.500M21.500 17.500l-1-2.700-2.700 1',
  undo: 'M9 14L4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11',
  eye: 'M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  behind: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 21v-4a6 6 0 0 1 12 0v4M3 21h18',
  run: 'M14 3.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zM6 11l3-3h5l2 3.500 3 1M11 8l-2 5 4 3-1 5M9 13l-2 4H3M2 9h3M1 12.500h3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  pin: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  way: 'M6 20c0-6 3-5 6-8s2-5 2-8M10 7l4-4 4 4', arrow: 'M4 12h15M13 6l6 6-6 6', back: 'M20 12H5M11 6l-6 6 6 6',
  card: 'M3 6h18v12H3zM3 10h18M6 15h4', cash: 'M3 6h18v12H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6 9v0M18 15v0', phone: 'M7 3h10v18H7zM11 18h2',
  till: 'M4 20h16v-6H4zM6 14l1-5h7l1 5M16 9V4h4v4h-4M9 17h6', scale: 'M4 20h16l-1.500-9h-13zM5 8h14M12 8v3M9 16h6',
  heart: 'M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z',
  star: 'M12 3.500l2.600 5.500 6 .800-4.400 4.100 1.100 6L12 17l-5.300 2.900 1.100-6L3.400 9.800l6-.800z',
  print: 'M7 9V3h10v6M5 9h14v8h-3M8 17H5v0M8 14h8v7H8z', door: 'M5 21V4l9-1v18zM14 6h5v15M11 12v1', truck: 'M2 6h12v11H2zM14 10h4l4 4v3h-8M6.500 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17.500 15.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 22, fill }: { name: IconName; size?: number; fill?: boolean }) => (
  <svg className="ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden fill={fill ? 'currentColor' : 'none'}><path d={ICONS[name]} /></svg>
);

/** Цена как на ценнике: тысячи крупно, остаток верхним индексом. */
export function Price({ value, unit = 'piece', size = 30, total }: { value: number; unit?: Unit; size?: number; total?: boolean }) {
  const lang = useStore((s) => s.lang);
  const s = num(value);
  const cut = s.lastIndexOf(' ');
  return (
    <span className={`price${total ? ' is-total' : ''}`} style={{ fontSize: size }} aria-label={`${s} ${priceUnit(lang, unit)}`}>
      <b>{cut > 0 ? s.slice(0, cut) : s}</b>
      <span><i>{cut > 0 ? s.slice(cut + 1) : ''}</i><small>{priceUnit(lang, unit)}</small></span>
    </span>
  );
}

export function Thumb({ p, size = 64 }: { p: Product; size?: number }) {
  const lang = useStore((s) => s.lang);
  const [src, setSrc] = useState<string | null>(null); // null — ещё не нарисована, '' — нарисовать нечем (нет WebGL)
  useEffect(() => {
    // По одной картинке за раз, чтобы открытие списка не подвисало.
    const id = setTimeout(() => setSrc(thumbOf(p)), 0);
    return () => clearTimeout(id);
  }, [p]);
  if (src) return <img className="thumb" src={src} width={size} height={size} alt="" />;
  const box = { width: size, height: size };
  return src === null ? <span className="thumb" style={box} />
    : <span className="thumb no-pic" style={{ ...box, fontSize: size * 0.4, background: p.category?.color ?? undefined }} aria-hidden>{pick(lang, p.name)[0]}</span>;
}

export function Stepper({ p, value, available = true }: { p: Product; value: number; available?: boolean }) {
  const { setQty, busy, lang, products } = useStore();
  const t = useT();
  const step = p.weightStep || 1;
  const stock = products.get(p.id)?.stock ?? p.stock;
  const go = (d: number) => void setQty(p.id, Math.round((value + d * step) * 1000) / 1000);
  const wait = busy.has(p.id);
  return (
    <div className={`stepper${available ? '' : ' is-bad'}`}>
      <button onClick={() => go(-1)} disabled={wait} aria-label={t('putBack')}><Icon name="minus" size={17} /></button>
      <output>{p.unit === 'piece' ? value : qty(lang, value, p.unit)}</output>
      <button onClick={() => go(1)} disabled={wait || value + step > stock} aria-label={t('take')}><Icon name="plus" size={17} /></button>
    </div>
  );
}

export function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return (
    <span className="stars" role={onPick ? 'radiogroup' : 'img'} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => onPick
        ? <button type="button" key={n} onClick={() => onPick(n)} className={n <= value ? 'on' : ''} role="radio" aria-checked={n === value} aria-label={String(n)}><Icon name="star" size={28} fill={n <= value} /></button>
        : <span key={n} className={n <= Math.round(value) ? 'on' : ''}><Icon name="star" size={16} fill={n <= Math.round(value)} /></span>)}
    </span>
  );
}

/** Окно или боковая панель. Фокус заходит внутрь и остаётся там. */
export function Panel({ title, sub, side, dark, wide, foot, head, children }: {
  title: ReactNode; sub?: ReactNode; side?: boolean; dark?: boolean; wide?: number; foot?: ReactNode; head?: ReactNode; children: ReactNode;
}) {
  const t = useT();
  const open = useStore((s) => s.open);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.contains(document.activeElement)) el.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea')].filter((q) => q.offsetParent);
      if (!all.length) return;
      const first = all[0];
      const last = all[all.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    el.addEventListener('keydown', trap);
    return () => el.removeEventListener('keydown', trap);
  }, []);
  return (
    <div className={`veil${side ? ' is-side' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && !dark && open(null)}>
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal className={`panel${side ? ' is-side' : ''}${dark ? ' is-dark' : ''}`} style={wide ? ({ '--w': `${wide}px` } as CSSProperties) : undefined}>
        <header>
          <h2>{title}</h2>
          {sub && <span className="sub">{sub}</span>}
          {head}
          <button className="close" onClick={() => open(null)} aria-label={t('close')}><kbd>Esc</kbd><Icon name="x" /></button>
        </header>
        <div className="body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </section>
    </div>
  );
}

export function ErrorBox({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  const lang = useStore((s) => s.lang);
  return (
    <div className="errbox" role="alert">
      <p>{errorText(lang, error)}</p>
      <button className="btn btn-s" onClick={retry}>{t('retry')}</button>
    </div>
  );
}

/** Загрузка с сервера: данные, ошибка и повтор. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data: T | null; error: unknown }>({ data: null, error: null });
  const seq = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => {
    const n = ++seq.current;
    set((s) => ({ ...s, error: null }));
    fn().then((data) => n === seq.current && set({ data, error: null }), (error) => n === seq.current && set((s) => ({ ...s, error })));
  }, deps);
  useEffect(load, [load]);
  return { ...state, load };
}
export const Loaded = <T,>({ q, children }: { q: { data: T | null; error: unknown; load: () => void }; children: (d: T) => ReactNode }) =>
  q.error ? <ErrorBox error={q.error} retry={q.load} /> : q.data === null ? <div className="spin" role="status" /> : <>{children(q.data)}</>;

export const Field = ({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="field"><span>{label}</span><input {...p} />{hint && <small>{hint}</small>}</label>
);
export const dateTime = (iso: string) => new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
