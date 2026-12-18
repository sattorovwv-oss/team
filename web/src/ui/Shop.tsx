import { useEffect, useMemo, useState } from 'react';
import { api, fileUrl } from '../api/client';
import type { Banner, Product } from '../api/types';
import { brandOf, glyphs, money, num, pick, qty, searchable } from '../i18n';
import { type Filter, player, useStore, useT } from '../store';
import { toWorld } from '../three/layout';
import { PlanView } from './PlanView';
import { shirtOf, walkers } from '../presence';
import { dateTime, ErrorBox, Icon, Loaded, Panel, Price, Stars, Stepper, Thumb, useLoad } from './kit';

export const isDeal = (p: Product) => p.promoType !== 'none' || p.discountPercent > 0;

/** Товар на «полке»: картинка, ценник, кнопки. */
function Tile({ p }: { p: Product }) {
  const { lang, add, busy, routeToProduct, open, cart } = useStore();
  const t = useT();
  const line = cart?.items.find((l) => l.productId === p.id);
  const yellow = p.promoType === 'super_narx';
  return (
    <article className="tile">
      <button className="tile-pic" onClick={() => open({ kind: 'product', id: p.id })} aria-label={pick(lang, p.name)}>
        <Thumb p={p} size={128} />{p.isNew && !p.promoLabel && <span className="new">{t('newBadge')}</span>}
      </button>
      <div className={`ticket tile-tag${yellow ? ' is-yellow' : ''}`}>
        {p.promoLabel && <div className="tile-promo">{pick(lang, p.promoLabel)}</div>}
        <div className="tile-price"><Price value={p.price} unit={p.unit} />{p.oldPrice && <span><b>−{p.discountPercent} %</b><s>{num(p.oldPrice)}</s></span>}</div>
        <p><b>{brandOf(lang, p)}</b>{pick(lang, p.name)}</p>
        <small>{p.size ?? ''}{p.stock <= 0 && <em className="bad"> {t('outOfStock')}</em>}</small>
      </div>
      {line ? <div className="tile-step"><Stepper p={p} value={line.quantity} /></div>
        : <button className="btn btn-s" disabled={p.stock <= 0 || busy.has(p.id)} onClick={() => void add(p.id)}><Icon name="basket" size={19} /> {t('toCart')}</button>}
      <button className="way" onClick={() => void routeToProduct(p.id)}><Icon name="way" size={19} /> {t('showWay')}</button>
    </article>
  );
}

function BannerCard({ b, onGo }: { b: Banner; onGo: (f: Filter) => void }) {
  const lang = useStore((s) => s.lang);
  const [pic, setPic] = useState(true);
  const q = b.link?.includes('onSale') ? 'deals' : b.link?.includes('isNew') ? 'new' : null;
  return (
    <button className="banner" disabled={!q} onClick={() => q && onGo(q)}>
      {pic && b.image && <img src={fileUrl(b.image)} alt="" onError={() => setPic(false)} />}
      <b>{pick(lang, b.title)}</b>{b.subtitle && <small>{pick(lang, b.subtitle)}</small>}
    </button>
  );
}

export function SearchPanel({ start }: { start?: Filter }) {
  const { products, categories, lang, banners } = useStore();
  const t = useT();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<Filter>(start ?? 'deals');
  const [found, setFound] = useState<{ q: string; ids: number[] } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [again, setAgain] = useState(0);
  const q = searchable(text.trim());

  useEffect(() => {
    setError(null);
    if (!q) return setFound(null);
    let live = true;
    const id = setTimeout(() => {
      api.search(q).then((r) => live && setFound({ q, ids: r.items.map((p) => p.id) }), (e) => live && setError(e));
    }, 250);
    return () => { live = false; clearTimeout(id); };
  }, [q, again]);

  // Товары разделов верхнего уровня включают подразделы.
  const groups = useMemo(() => categories.map((c) => {
    const ids = new Set([c.id, ...(c.children ?? []).map((x) => x.id)]);
    return { c, list: [...products.values()].filter((p) => p.categoryId && ids.has(p.categoryId)) };
  }), [categories, products]);
  const all = [...products.values()];
  const list = q
    ? (found?.ids ?? []).map((id) => products.get(id)).filter((p) => !!p)
    : filter === 'deals' ? all.filter(isDeal) : filter === 'new' ? all.filter((p) => p.isNew) : filter === 'all' ? all : groups.find((x) => x.c.id === filter)?.list ?? [];
  const title = q ? t('found', list.length) : filter === 'deals' ? t('deals') : filter === 'new' ? t('newItems') : filter === 'all' ? t('allGoods') : pick(lang, groups.find((x) => x.c.id === filter)?.c.name);
  const go = (f: Filter) => { setFilter(f); setText(''); };
  const item = (f: Filter, name: string, color: string, count: number) => (
    <button key={String(f)} aria-pressed={!q && f === filter} onClick={() => go(f)}><i style={{ background: color }} />{name}<small>{count}</small></button>
  );

  return (
    <Panel title={t('whatLooking')} wide={1160} head={
      <label className="searchbox"><Icon name="search" /><input autoFocus type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('nameOrBrand')} aria-label={t('nameOrBrand')} /></label>
    }>
      <div className="search">
        <nav className="cats">
          {item('deals', t('deals'), '#d8232a', all.filter(isDeal).length)}
          {item('new', t('newItems'), '#ffdf3a', all.filter((p) => p.isNew).length)}
          {item('all', t('allGoods'), '#3b3b42', all.length)}
          {groups.map(({ c, list: l }) => item(c.id, pick(lang, c.name), c.color ?? '#999', l.length))}
        </nav>
        <div className="results">
          {!q && typeof filter === 'string' && banners.length > 0 && <div className="banners">{banners.map((b) => <BannerCard key={b.id} b={b} onGo={go} />)}</div>}
          <h3>{q && !found && !error ? '…' : title}</h3>
          {error ? <ErrorBox error={error} retry={() => setAgain(again + 1)} />
            : q && found?.q !== q && !list.length ? <div className="spin" />
            : list.length ? <div className="shelf">{list.map((p) => <Tile key={p.id} p={p} />)}</div>
            : <div className="empty"><b>{t('nothing')}</b><p>{t('nothingHint')}</p></div>}
        </div>
      </div>
    </Panel>
  );
}

export function CartPanel() {
  const { cart, lang, products, setQty, routeToProduct, goToTill, routeToTill, open, add, clearCart, user, busy } = useStore();
  const t = useT();
  const s = cart?.summary;
  useEffect(() => { void useStore.getState().refreshCart().catch((e) => useStore.getState().fail(e)); }, []);

  if (!cart?.items.length) {
    const deals = [...products.values()].filter((p) => isDeal(p) && p.stock > 0).slice(0, 5);
    return (
      <Panel side title={t('cart')}>
        <div className="pad">
          <div className="ticket zero"><Price value={0} size={56} /> <b>{t('cartEmpty')}</b></div>
          <p>{t('cartEmptyHint')}</p>
          <div className="row"><button className="btn" onClick={() => open({ kind: 'search' })}><Icon name="search" /> {t('findProduct')}</button>
            {!user && <button className="btn btn-q" onClick={() => open({ kind: 'auth', then: { kind: 'cart' } })}>{t('login')}</button>}</div>
          <h3>{t('todayDeals')}</h3>
          {deals.map((p) => (
            <div className="deal" key={p.id}>
              <Thumb p={p} /><div><em>{pick(lang, p.promoLabel)}</em><b>{pick(lang, p.name)}</b><small>{p.size}</small></div>
              <span className={`ticket mini${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}><Price value={p.price} unit={p.unit} size={25} /></span>
              <button className="plus" disabled={busy.has(p.id)} onClick={() => void add(p.id)} aria-label={`${t('toCart')}: ${pick(lang, p.name)}`}><Icon name="plus" /></button>
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  return (
    <Panel side title={t('cart')} sub={t('nItems', s!.units)} foot={
      <div className="sumbox">
        {s!.savings > 0 && <div className="line save"><span>{t('saved')}</span><b>−{money(lang, s!.savings)}</b></div>}
        <div className="line total"><span>{t('total')}</span><Price total value={s!.subtotal} size={46} /></div>
        <button className="btn btn-l" onClick={goToTill}>{t('toCheckout')} <Icon name="arrow" /></button>
        <div className="links">
          <button className="link" onClick={routeToTill}><Icon name="way" size={18} /> {t('routeCheckout')}</button>
          <button className="link" onClick={() => open({ kind: 'order' })}><Icon name="truck" size={18} /> {t('toDelivery')}</button>
        </div>
      </div>
    }>
      <ul className="lines">
        {cart.items.map((l) => {
          const p = l.product;
          return (
            <li key={l.productId}>
              <button className="pic" onClick={() => open({ kind: 'product', id: p.id })} aria-label={pick(lang, p.name)}><Thumb p={products.get(p.id) ?? p} size={68} /></button>
              <div className="l-name"><b>{brandOf(lang, p)}{pick(lang, p.name)}</b><small>{[p.size, `${num(p.price)} × ${qty(lang, l.quantity, p.unit)}`].filter(Boolean).join(' · ')}</small>
                {l.freeUnits > 0 && <em>{t('freePieces', qty(lang, l.freeUnits, p.unit))}</em>}
                {!l.available && <em className="bad">{t('notEnough', qty(lang, p.stock, p.unit))}</em>}</div>
              <div className="l-sum">{l.savings > 0 && <small>−{num(l.savings)}</small>}<b>{num(l.lineTotal)}</b></div>
              <Stepper p={p} value={l.quantity} available={l.available} />
              <button className="link" onClick={() => void routeToProduct(p.id)}><Icon name="pin" size={18} /> {t('where')}</button>
              <button className="trash" disabled={busy.has(p.id)} onClick={() => void setQty(p.id, 0)} aria-label={`${t('remove')}: ${pick(lang, p.name)}`}><Icon name="trash" size={20} /></button>
            </li>
          );
        })}
      </ul>
      <button className="link clear" onClick={() => void clearCart()}>{t('clearCart')}</button>
    </Panel>
  );
}

export function ProductPanel({ id }: { id: number }) {
  const { lang, products, add, busy, cart, favorite, routeToProduct, open, user, fail, toast, refreshProducts } = useStore();
  const t = useT();
  const fresh = useLoad(() => api.product(id), [id]);
  const reviews = useLoad(() => api.reviews(id), [id]);
  const similar = useLoad(() => api.similar(id), [id]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const mine = reviews.data?.items.find((r) => r.userId === user?.id);
  useEffect(() => { if (mine) { setRating(mine.rating); setComment(mine.comment ?? ''); } }, [mine]);
  // Избранное живёт в каталоге, остальное — самое свежее с сервера.
  const p = fresh.data ? { ...fresh.data, isFavorite: products.get(id)?.isFavorite ?? fresh.data.isFavorite } : products.get(id);
  if (!p) return <Panel title="…" wide={860}><div className="pad"><Loaded q={fresh}>{() => null}</Loaded></div></Panel>;
  const line = cart?.items.find((l) => l.productId === id);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try { await api.review(id, rating, comment.trim()); toast(t('savedOk')); reviews.load(); fresh.load(); void refreshProducts(); } catch (x) { fail(x); }
    setSending(false);
  };
  const drop = async (rid: number) => {
    try { await api.deleteReview(rid); setRating(0); setComment(''); reviews.load(); fresh.load(); void refreshProducts(); } catch (x) { fail(x); }
  };
  return (
    <Panel title={pick(lang, p.name)} wide={900}>
      <div className="product">
        <div className="product-pic"><Thumb p={p} size={220} /></div>
        <div className="product-main">
          {p.promoLabel && <span className={`tab${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}>{pick(lang, p.promoLabel)}</span>}
          <div className="product-price"><Price value={p.price} unit={p.unit} size={58} />{p.oldPrice && <span><b>−{p.discountPercent} %</b><s>{num(p.oldPrice)}</s></span>}</div>
          <div className="row"><Stars value={p.rating} /> <span>{p.rating || '—'} · {t('reviews')}: {p.reviewCount}</span></div>
          <p>{pick(lang, p.description)}</p>
          <dl>
            {p.brand && <><dt>{t('brand')}</dt><dd>{glyphs([p.brand.name, p.brand.country].filter(Boolean).join(', '))}</dd></>}
            {p.category && <><dt>{t('category')}</dt><dd>{pick(lang, p.category.name)}</dd></>}
            {p.shelf && <><dt>{t('shelf')}</dt><dd>{pick(lang, p.section?.name)} {p.shelf}</dd></>}
            <dt>{t('stock')}</dt><dd data-stock={p.stock}>{p.stock > 0 ? qty(lang, p.stock, p.unit) : t('outOfStock')}</dd>
          </dl>
          <div className="row">
            {line ? <Stepper p={p} value={line.quantity} /> : <button className="btn" disabled={p.stock <= 0 || busy.has(id)} onClick={() => void add(id)}><Icon name="basket" /> {t('toCart')}</button>}
            <button className={`btn btn-q fav${p.isFavorite ? ' on' : ''}`} aria-pressed={!!p.isFavorite} onClick={() => void favorite(id)}><Icon name="heart" fill={p.isFavorite} /> {p.isFavorite ? t('inFav') : t('addFav')}</button>
            {p.unit === 'kg' && <button className="btn btn-q" onClick={() => open({ kind: 'scale', productId: id })}><Icon name="scale" /> {t('weigh')}</button>}
            <button className="link" onClick={() => void routeToProduct(id)}><Icon name="way" size={18} /> {t('showWay')}</button>
          </div>
        </div>
        <div className="product-more">
          <h3>{t('reviews')}</h3>
          <Loaded q={reviews}>{(r) => r.items.length ? <ul className="reviews">{r.items.map((x) => (
            <li key={x.id}><b>{glyphs(x.user?.fullName ?? '')}</b> <Stars value={x.rating} /> <small>{dateTime(x.createdAt)}</small>{x.comment && <p>{x.comment}</p>}
              {x.userId === user?.id && <button className="link" onClick={() => void drop(x.id)}><Icon name="trash" size={16} /> {t('remove')}</button>}</li>
          ))}</ul> : <p className="dim">{t('noReviews')}</p>}</Loaded>
          {user ? (
            <form className="review" onSubmit={send}>
              <b>{t('yourReview')}</b><Stars value={rating} onPick={setRating} />
              <textarea value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder={t('comment')} aria-label={t('comment')} rows={2} />
              <button className="btn btn-s" disabled={!rating || sending}>{t('send')}</button>
            </form>
          ) : <button className="btn btn-s btn-q" onClick={() => open({ kind: 'auth', then: { kind: 'product', id } })}>{t('login')}</button>}
          {!!similar.data?.length && <><h3>{t('similar')}</h3><div className="shelf">{similar.data.map((x) => <Tile key={x.id} p={products.get(x.id) ?? x} />)}</div></>}
        </div>
      </div>
    </Panel>
  );
}

export function MapPanel() {
  const { map, layout, lang, route, routeTo, routeToTill } = useStore();
  const t = useT();
  // Другие покупатели ходят и при открытой карте — перерисовываем их точки дважды в секунду.
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, []);
  if (!map || !layout) return null;
  const { width: W, height: H } = layout;
  const deg = (-player.yaw * 180) / Math.PI;
  const go = (id: number) => {
    const s = map.sections.find((q) => q.id === id)!;
    if (s.type === 'checkout') return routeToTill();
    const rack = layout.racks.find((r) => r.section.id === id);
    const spot = s.type === 'scale' && layout.scaleStand ? layout.scaleStand : rack ? toWorld(rack, 0, rack.depth / 2 + 0.6) : { x: s.x + s.width / 2, z: s.y + s.height / 2 };
    routeTo(spot, pick(lang, s.name));
  };
  return (
    <Panel title={t('storeMap')} sub={t('pickSection')} wide={1200}>
      <div className="map">
        <PlanView W={W} H={H} sections={map.sections} lang={lang} go={go}>
          <svg viewBox={`0 0 ${W} ${H}`}>
            <defs><pattern id="g" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M2 0H0V2" fill="none" stroke="#e5d9c5" strokeWidth=".06" /></pattern></defs>
            <rect width={W} height={H} fill="#f3ecdf" /><rect width={W} height={H} fill="url(#g)" />
            {map.sections.map((s) => <rect key={s.id} className="zone-hit" x={s.x} y={s.y} width={s.width} height={s.height} rx=".3" fill={s.type === 'zone' ? s.color ?? '#999' : '#8a8a90'} fillOpacity=".16" onClick={() => go(s.id)} />)}
            {layout.racks.map((r) => <rect key={r.id} x={r.x - (r.turned ? r.depth : r.len) / 2} y={r.z - (r.turned ? r.len : r.depth) / 2} width={r.turned ? r.depth : r.len} height={r.turned ? r.len : r.depth} rx=".12" fill={r.section.color ?? '#999'} pointerEvents="none" />)}
            {layout.counters.map((c, i) => <g key={i} pointerEvents="none"><rect x={c.x - c.width / 2} y={c.z - c.len / 2} width={c.width} height={c.len} rx=".12" fill="#26262b" /><rect x={c.x - 0.1} y={c.z - c.len / 3} width=".2" height={c.len * 0.66} fill="#ffdf3a" /></g>)}
            {route && <><polyline points={route.points.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#fff" strokeWidth=".6" strokeLinejoin="round" strokeLinecap="round" /><polyline points={route.points.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#d8232a" strokeWidth=".32" strokeLinejoin="round" strokeLinecap="round" /><circle cx={route.goal.x} cy={route.goal.z} r=".45" fill="#d8232a" stroke="#fff" strokeWidth=".15" /></>}
            {[...walkers].map(([id, w]) => <circle key={id} cx={w.x} cy={w.z} r=".6" fill={shirtOf(id)} stroke="#17151a" strokeWidth=".18" pointerEvents="none" />)}
            <path transform={`translate(${player.x} ${player.z}) rotate(${deg})`} d="M0-.9L.65.75 0 .4-.65.75z" fill="#17151a" stroke="#fff" strokeWidth=".16" strokeLinejoin="round" />
          </svg>
        </PlanView>
        <p className="dim">▲ {t('youHere')}</p>
        {/* На телефоне подписи на плане не помещаются — вместо них список отделов */}
        <nav className="map-list">{map.sections.map((s) => <button key={s.id} onClick={() => go(s.id)}><i style={{ background: s.type === 'zone' ? s.color ?? '#999' : '#26262b' }} />{pick(lang, s.name)}</button>)}</nav>
      </div>
    </Panel>
  );
}
