import { useEffect, useRef, useState } from 'react';
import { HEROES, saveHero } from '../heroes';
import { brandOf, glyphs, LANG_NAMES, LANGS, num, pick, qty } from '../i18n';
import { shirtOf, walkers } from '../presence';
import { BOOST_TIME, inCart, player, useStore, useT } from '../store';
import { act, lockPointer, pace, setTilt, stick, tilt, undo } from '../three/Store3D';
import { toWorld } from '../three/layout';
import { type CamMode, camMode, nextCam } from '../three/cam';
import { secondName, tajikName } from '../three/tajik';
import { Icon, Price, Thumb } from './kit';
import { NearCard, Who } from './Talk';

export const TOUCH = matchMedia('(pointer: coarse)').matches;

export function LangSwitch() {
  const { lang, setSettings } = useStore();
  return (
    <div className="seg is-dark" role="group">
      {LANGS.map((l) => <button key={l} aria-pressed={l === lang} onClick={() => setSettings({ language: l })}>{LANG_NAMES[l]}</button>)}
    </div>
  );
}

export function Start() {
  const t = useT();
  const { products, user, open, hero, lang } = useStore();
  const [picking, setPicking] = useState(false);
  const show = ['coca-cola-1-5', 'sut-3-2', 'kok-choy-zira'].map((s) => [...products.values()].find((p) => p.slug === s)).filter((p) => !!p);
  const enter = () => {
    saveHero(hero);
    useStore.setState({ entered: true });
    // С товаром в корзине (вернулся после перерыва) — сразу с тележкой; иначе показываем, где взять
    const s = useStore.getState();
    if (s.cart?.items.length) useStore.setState({ carry: 'cart', trolley: true }); else s.showCarriers();
    if (!TOUCH) lockPointer(document.querySelector('#view canvas'));
  };
  if (picking) return (
    <main className="start pick">
      <div className="pick-box">
        <h2>{t('pickHero')}</h2>
        <div className="frieze" />
        <div className="heroes" role="group" aria-label={t('pickHero')}>
          {HEROES.map((h, i) => (
            <button key={h.photo} aria-pressed={i === hero} onClick={() => useStore.setState({ hero: i })}>
              <img src={h.photo} alt="" width={326} height={690} /><span>{pick(lang, h.name)}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-l" autoFocus onClick={enter}>{t('enter')} <Icon name="arrow" /></button>
      </div>
    </main>
  );
  return (
    <main className="start">
      <div className="start-top"><LangSwitch /></div>
      <div className="sign">
        <div className="sign-red">
          <p className="sign-top">Супермаркети</p><h1>Тоҷикистон <em>3D</em></h1>
          <div className="sign-art">{show.map((p) => <Thumb key={p.id} p={p} size={180} />)}</div>
        </div>
        <div className="frieze" />
        <p className="sign-band">{t('tagline')}</p>
        <div className="sign-card">
          <p>{t('intro')}</p>
          <button className="btn btn-l" autoFocus onClick={() => setPicking(true)}>{t('enter')} <Icon name="arrow" /></button>
          {user
            ? <button className="link" onClick={() => open({ kind: 'account', tab: 'profile' })}><Icon name="user" size={18} /> {glyphs(user.fullName)}</button>
            : <button className="link" onClick={() => open({ kind: 'auth' })}><Icon name="user" size={18} /> {t('login')} / {t('register')}</button>}
        </div>
      </div>
      {!TOUCH && (
        <ul className="rail">
          <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> {t('walk')}</li>
          <li><span className="mouse" /> {t('look')}</li>
          <li><kbd>E</kbd> {t('take')}</li><li><kbd>B</kbd> {t('cart')}</li><li><kbd>F</kbd> {t('search')}</li>
        </ul>
      )}
    </main>
  );
}

function MiniMap() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    const S = 320;
    const K = 13; // пикселей на метр
    let id = 0;
    let n = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      if (n++ % 2) return;
      const { layout, route } = useStore.getState();
      if (!layout) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#cdc3b3';
      g.fillRect(0, 0, S, S);
      g.translate(S / 2, S * 0.6);
      g.rotate(player.yaw);
      g.scale(K, K);
      g.translate(-player.x, -player.z);
      g.fillStyle = '#f3ecdf';
      g.fillRect(0, 0, layout.width, layout.height);
      g.strokeStyle = '#e5d9c5'; g.lineWidth = 0.05;
      g.beginPath();
      for (let x = 0; x <= layout.width; x += 2) { g.moveTo(x, 0); g.lineTo(x, layout.height); }
      for (let y = 0; y <= layout.height; y += 2) { g.moveTo(0, y); g.lineTo(layout.width, y); }
      g.stroke();
      for (const r of layout.racks) {
        const a = toWorld(r, -r.len / 2, -r.depth / 2);
        const b = toWorld(r, r.len / 2, r.depth / 2);
        g.fillStyle = r.section.color ?? '#999';
        g.fillRect(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.abs(a.x - b.x), Math.abs(a.z - b.z));
      }
      for (const c of layout.counters) {
        g.fillStyle = '#26262b'; g.fillRect(c.x - c.width / 2, c.z - c.len / 2, c.width, c.len);
        g.fillStyle = '#ffdf3a'; g.fillRect(c.x - 0.1, c.z - c.len / 3, 0.2, c.len * 0.66);
      }
      if (layout.scale) { g.fillStyle = '#8a8a90'; g.fillRect(layout.scale.x - 0.35, layout.scale.z - 0.35, 0.7, 0.7); }
      g.strokeStyle = '#2a2a30'; g.lineWidth = 0.22;
      g.strokeRect(0, 0, layout.width, layout.height);
      if (route) {
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (const [c, w] of [['#fff', 0.75], ['#d8232a', 0.42]] as const) {
          g.strokeStyle = c; g.lineWidth = w;
          g.beginPath(); g.moveTo(player.x, player.z);
          route.points.slice(1).forEach((p) => g.lineTo(p.x, p.z));
          g.stroke();
        }
        g.fillStyle = '#d8232a'; g.beginPath(); g.arc(route.goal.x, route.goal.z, 0.5, 0, 7); g.fill();
      }
      for (const [id, w] of walkers) {
        g.fillStyle = shirtOf(id); g.strokeStyle = '#17151a'; g.lineWidth = 0.3;
        g.beginPath(); g.arc(w.x, w.z, 0.85, 0, 7); g.fill(); g.stroke();
      }
      g.setTransform(1, 0, 0, 1, S / 2, S * 0.6);
      g.fillStyle = '#17151a'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(0, -22); g.lineTo(16, 18); g.lineTo(0, 9); g.lineTo(-16, 18); g.closePath(); g.stroke(); g.fill();
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} width={320} height={320} />;
}

function RouteChip() {
  const { route, lang } = useStore();
  const t = useT();
  const arrow = useRef<HTMLSpanElement>(null);
  const dist = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!route) return;
    let id = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const [, next = route.goal] = route.points;
      const a = Math.atan2(next.x - player.x, -(next.z - player.z)) + player.yaw;
      if (!arrow.current || !dist.current) return; // подсказка уже убрана с экрана
      arrow.current.style.transform = `rotate(${a}rad)`;
      let d = 0;
      let p: { x: number; z: number } = player;
      for (const q of route.points.slice(1)) { d += Math.hypot(q.x - p.x, q.z - p.z); p = q; }
      dist.current!.textContent = t('meters', Math.max(1, Math.round(d)));
    };
    draw();
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, lang]);
  if (!route) return null;
  return (
    <div className="route">
      <span className="route-arrow"><span ref={arrow}><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 20V5M5.500 11L12 4.500 18.500 11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span></span>
      <span><b>{route.name}</b><small ref={dist} /></span>
      <button onClick={() => useStore.setState({ route: null })} aria-label={t('stopRoute')}><Icon name="x" size={17} /><kbd>X</kbd></button>
    </div>
  );
}

/** Кофе в руке: сколько осталось и кнопка «Пить». */
function CoffeeBar() {
  const { cup, coffee, panel } = useStore();
  const t = useT();
  if ((cup !== 'hot' && cup !== 'lid') || panel) return null;
  return (
    <div className="coffeebar">
      <span className="coffee-left" aria-label={`${Math.round(coffee * 100)}%`}><i style={{ height: `${coffee * 100}%` }} /></span>
      <button className="btn btn-s" onClick={() => useStore.getState().drink()}><Icon name="cup" /> {t('drink')} <kbd>G</kbd></button>
    </div>
  );
}

/** Ускорение от кофе: значок бегуна тускнеет вместе с остатком времени и исчезает, когда оно кончилось. */
function BoostBadge() {
  const boost = useStore((s) => s.boost);
  const t = useT();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!boost) return;
    const draw = () => { if (ref.current) ref.current.style.opacity = String(0.2 + 0.8 * Math.min(1, Math.max(0, (boost - performance.now()) / BOOST_TIME))); };
    draw();
    const id = setInterval(draw, 250);
    return () => clearInterval(id);
  }, [boost]);
  if (!boost) return null;
  return <span ref={ref} className="boost" role="img" aria-label={t('boostOn')}><Icon name="run" size={32} /></span>;
}

/** Поставить свою тележку или корзинку на пол, чтобы походить без неё. */
function PutDown() {
  const { carry, panel, focus } = useStore();
  const t = useT();
  if (carry === 'none' || panel || focus) return null;
  return (
    <button className="putdown" onClick={() => useStore.getState().putDown()}>
      <Icon name={carry === 'cart' ? 'basket' : 'hand'} size={18} />{t('putDown')} <kbd>T</kbd>
    </button>
  );
}

function FocusCard() {
  const { focus, products, cart, pending, lang, busy, cup, left: dropped } = useStore();
  const t = useT();
  if (!focus) return null;
  if (focus.kind === 'cups' || focus.kind === 'machine' || focus.kind === 'lids') {
    const busyPour = cup === 'pouring';
    const text = focus.kind === 'cups' ? t('takeCup') : focus.kind === 'lids' ? t('putLid') : cup === 'hand' ? t('putCup') : cup === 'placed' ? t('pourCoffee') : cup === 'ready' ? t('takeCoffee') : t('pouring');
    return (
      <button className="prompt" onClick={act} disabled={busyPour}>
        <span className="prompt-ico"><Icon name="cup" /></span>{text} {!busyPour && <kbd>E</kbd>}
      </button>
    );
  }
  if (focus.kind === 'door') {
    return (
      <button className="prompt" onClick={act}>
        <span className="prompt-ico"><Icon name="fridge" /></span>
        {t(focus.open ? 'closeFridge' : 'openFridge')} <kbd>E</kbd>
      </button>
    );
  }
  if (focus.kind !== 'product') {
    const empty = focus.kind === 'till' && !cart?.items.length;
    return (
      <button className="prompt" onClick={act}>
        <span className="prompt-ico"><Icon name={focus.kind === 'till' ? 'till' : focus.kind === 'scale' ? 'scale' : 'basket'} /></span>
        {focus.kind === 'left' ? t(dropped?.kind === 'cart' ? 'takeYourCart' : 'takeYourBasket') : focus.kind === 'carts' ? t('takeCart') : focus.kind === 'baskets' ? t('takeBasket') : focus.kind === 'scale' ? t('weigh') : empty ? t('tillEmpty') : t('payAtTill')} {!empty && <kbd>E</kbd>}
      </button>
    );
  }
  const p = products.get(focus.id);
  if (!p) return null;
  const line = cart?.items.find((l) => l.productId === p.id);
  const mine = inCart({ cart, pending }, p.id);
  const left = Math.max(0, Math.round((p.stock - mine) * 1000) / 1000); // столько ещё на полке
  const out = left <= 0;
  return (
    <div className="focus">
      {p.promoLabel && <div className={`tab${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}>{pick(lang, p.promoLabel)}{p.discountPercent > 0 && <span> −{p.discountPercent} %</span>}</div>}
      <div className={`ticket focus-main${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}>
        <Thumb p={p} size={76} />
        <div className="focus-name">
          <b>{brandOf(lang, p)}{pick(lang, p.name)}</b>
          <small>{[p.size, p.shelf && `${t('shelf')} ${p.shelf}`].filter(Boolean).join(' · ')}</small>
          <small className={out ? 'bad' : ''}>{!out ? `${t('stock')}: ${qty(lang, left, p.unit)}` : t('outOfStock')}</small>
        </div>
        <div className="focus-price">{p.oldPrice && <s>{num(p.oldPrice)}</s>}<Price value={p.price} unit={p.unit} size={44} /></div>
      </div>
      <div className="focus-rail">
        <button onClick={act} disabled={out || busy.has(p.id)}><kbd>E</kbd> {out ? t('outOfStock') : t('takeN', qty(lang, p.weightStep, p.unit))}</button>
        {line && <button onClick={undo} disabled={busy.has(p.id)}><kbd>R</kbd> {t('putBack')}</button>}
        <button onClick={() => useStore.getState().open({ kind: 'product', id: p.id })}><kbd>Q</kbd> {t('aboutItem')}</button>
        {mine > 0 && <span>{t('inCart', qty(lang, mine, p.unit))}</span>}
      </div>
    </div>
  );
}

/** Телефон: белый ценник товара под прицелом. Тап по нему — подробнее о товаре. */
function PhoneFocus() {
  const { focus, products, cart, pending, lang } = useStore();
  const t = useT();
  if (!focus) return null;
  // Тележки, корзинки и кофе: та же подсказка, что на компьютере
  if (focus.kind !== 'product' && focus.kind !== 'door' && focus.kind !== 'till' && focus.kind !== 'scale') return <FocusCard />;
  if (focus.kind === 'door') {
    return (
      <button className="prompt" onClick={act}>
        <span className="prompt-ico"><Icon name="fridge" /></span>
        {t(focus.open ? 'closeFridge' : 'openFridge')}
      </button>
    );
  }
  if (focus.kind !== 'product') {
    const empty = focus.kind === 'till' && !cart?.items.length;
    return (
      <button className="prompt" onClick={act}>
        <span className="prompt-ico"><Icon name={focus.kind === 'till' ? 'till' : 'scale'} /></span>
        {focus.kind === 'scale' ? t('weigh') : empty ? t('tillEmpty') : t('payAtTill')}
      </button>
    );
  }
  const p = products.get(focus.id);
  if (!p) return null;
  const mine = inCart({ cart, pending }, p.id);
  const brand = brandOf(lang, p).trim();
  return (
    <div className="pfocus">
      {p.promoLabel && <div className={`tab${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}>{pick(lang, p.promoLabel)}{p.discountPercent > 0 && <span> −{p.discountPercent} %</span>}</div>}
      <button className={`ticket pfocus-main${p.promoType === 'super_narx' ? ' is-yellow' : ''}`} onClick={() => useStore.getState().open({ kind: 'product', id: p.id })}>
        <Thumb p={p} size={64} />
        <span className="pfocus-name">
          {brand && <small>{brand}</small>}
          <b>{pick(lang, p.name)}</b>
          <small>{p.size}{mine > 0 && <em> · {t('inCart', qty(lang, mine, p.unit))}</em>}</small>
        </span>
        <span className="pfocus-price">{p.oldPrice && <s>{num(p.oldPrice)}</s>}<Price value={p.price} unit={p.unit} size={36} /></span>
      </button>
    </div>
  );
}

/** Телефон: круглые кнопки справа внизу — взять в корзину и развернуться / вернуть на полку. */
function PhoneActions() {
  const { focus, cart, pending, busy, products, cup, coffee, carry } = useStore();
  // Пить можно, только когда в руке стакан с кофе
  const canDrink = (cup === 'hot' || cup === 'lid') && coffee > 0;
  const p = focus?.kind === 'product' ? products.get(focus.id) : undefined;
  const mine = p ? inCart({ cart, pending }, p.id) : 0;
  const out = p ? p.stock - mine <= 0 : false;
  const t = useT();
  const [tilted, setTilted] = useState(tilt.on);
  useEffect(() => () => setTilt(false), []);
  const flip = () => { setTilt(!tilt.on); setTilted(tilt.on); };
  return (
    <div className="pacts">
      {canDrink && <button className="pact-sm is-drink" onClick={() => useStore.getState().drink()} aria-label={t('drink')}><Icon name="cup" size={28} /><small>{t('drinkShort')}</small></button>}
      {p && mine > 0 && <button className="pact-sm" onClick={undo} disabled={busy.has(p.id)} aria-label={t('putBack')}><Icon name="undo" size={26} /></button>}
      {carry !== 'none' && !focus && <button className="pact-sm" onClick={() => useStore.getState().putDown()} aria-label={t('putDown')}><Icon name="hand" size={26} /></button>}
      <button className={`pact-sm${tilted ? ' is-on' : ''}`} onClick={flip} aria-pressed={tilted} aria-label="Tilt"><Icon name="turn" size={28} /></button>
      {p
        ? <button className="pact is-take" onClick={act} disabled={out || busy.has(p.id)} aria-label={t('take')}><Icon name="basket" size={38} /><em><Icon name="plus" size={16} /></em></button>
        : <button className="pact" onClick={act} aria-label={t('take')}><Icon name={focus?.kind === 'door' ? 'fridge' : 'hand'} size={36} /></button>}
    </div>
  );
}

/** Телефон: бег — нажал раз, бежит; нажал ещё раз, снова шагом. */
function RunButton() {
  const [run, setRun] = useState(pace.run);
  useEffect(() => () => { pace.run = false; }, []);
  return (
    <button className={`prun pact-sm${run ? ' is-on' : ''}`} onClick={() => { pace.run = !pace.run; setRun(pace.run); }} aria-pressed={run} aria-label="Run">
      <Icon name="run" size={30} />
    </button>
  );
}

/** Кнопка камеры: своими глазами ↔ со спины. */
function CamButton({ mode, set }: { mode: CamMode; set: (m: CamMode) => void }) {
  const icon = mode === 'eyes' ? 'eye' : 'behind';
  return (
    <button className="sq camb" onClick={() => set(nextCam())} aria-label="Camera">
      <Icon name={icon} size={26} />
    </button>
  );
}

function Joystick() {
  const knob = useRef<HTMLSpanElement>(null);
  // Джойстиком владеет один палец — тот, что его коснулся. Остальные пальцы его не трогают.
  const owner = useRef<number | null>(null);
  const set = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    Object.assign(stick, { x, y });
    const reach = r.width * 0.3;
    knob.current!.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
  };
  const reset = () => { owner.current = null; Object.assign(stick, { x: 0, y: 0 }); if (knob.current) knob.current.style.transform = ''; };
  const end = (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerId === owner.current) reset(); };
  useEffect(() => reset, []);
  return (
    <div
      className="stick"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (owner.current !== null) return;
        owner.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => e.pointerId === owner.current && set(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span ref={knob} />
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((x) => <div key={x.id} className={`toast${x.bad ? ' is-bad' : ''}${x.from ? ' is-talk' : ''}`}>{x.from && <Who id={x.from} />}{x.delta && <b className={x.delta[0] === '+' ? 'plus' : 'minus'}>{x.delta}</b>} {x.text}</div>)}
    </div>
  );
}

export function Hud() {
  const { cart, zone, map, lang, focus, locked, open, user, panel, hero } = useStore();
  const t = useT();
  const section = map?.sections.find((s) => s.id === zone);
  const [cam, setCam] = useState<CamMode>(camMode.now);
  return (
    <div className={`hud${TOUCH ? ' is-touch' : ''}`} inert={!!panel}>
      <div className="mm">
        <button className="mm-round" onClick={() => open({ kind: 'map' })} aria-label={t('map')}><MiniMap /></button>
        <kbd>M</kbd>
        {section && <div className="zone"><b>{tajikName(section)}</b><small>{secondName(section.name, lang)}</small></div>}
      </div>
      <RouteChip />
      <BoostBadge />
      {TOUCH && <CamButton mode={cam} set={setCam} />}
      <nav className="top">
        {!TOUCH && <CamButton mode={cam} set={setCam} />}
        <button className="sq" onClick={() => open({ kind: 'search' })} aria-label={t('search')}><Icon name="search" /><kbd>F</kbd></button>
        <button className="sq" onClick={() => open(user ? { kind: 'account', tab: 'orders' } : { kind: 'auth' })} aria-label={t('account')}><img className="face" src={HEROES[hero].face} alt="" /><kbd>P</kbd></button>
        <button className="sq" onClick={() => open({ kind: 'settings' })} aria-label={t('settings')}><Icon name="tune" /><kbd>H</kbd></button>
        <button className="cartbtn" onClick={() => open({ kind: 'cart' })}>
          <span className="cartico"><Icon name="basket" size={26} />{!!cart?.summary.units && <em>{cart.summary.units}</em>}</span>
          {cart?.summary.subtotal ? num(cart.summary.subtotal) : t('cart')}<kbd>B</kbd>
        </button>
      </nav>
      {!panel && cam === 'eyes' && <span className={`dot${focus?.kind === 'product' || focus?.kind === 'door' ? ' is-on' : ''}`} />}
      <div className="bottom">
        <NearCard />
        <CoffeeBar />
        {!TOUCH && <PutDown />}
        {TOUCH ? <PhoneFocus /> : <FocusCard />}
        {!locked && !TOUCH && !focus && !panel && <p className="hint">{t('clickToLook')}</p>}
      </div>
      {TOUCH && <Joystick />}
      {TOUCH && <PhoneActions />}
      {TOUCH && <RunButton />}
    </div>
  );
}
