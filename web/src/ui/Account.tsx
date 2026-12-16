import { type FormEvent, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Address, Order } from '../api/types';
import { type Key, LANG_NAMES, LANGS, money, num, pick, qty } from '../i18n';
import { type AccountTab, errorText, type Panel as PanelState, useStore, useT } from '../store';
import { dateTime, Field, Icon, Loaded, Panel, Price, Thumb, useLoad } from './kit';

/** Отправка формы: блокировка кнопки и понятная ошибка. */
function useSubmit(fn: () => Promise<void>, explain?: (e: unknown) => string | undefined) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await fn(); } catch (x) { setError(explain?.(x) ?? errorText(useStore.getState().lang, x)); }
    setBusy(false);
  };
  return { busy, onSubmit, error: error && <p className="bad" role="alert">{error}</p> };
}
const clean = (s: string) => s.replace(/[\s()-]/g, '');

export function AuthPanel({ then }: { then?: PanelState }) {
  const { auth, open, lang } = useStore();
  const t = useT();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ phone: '+998', password: '', fullName: '', email: '' });
  const on = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const form = useSubmit(async () => {
    const r = mode === 'login' ? await api.login(clean(f.phone), f.password)
      : await api.register({ phone: clean(f.phone), fullName: f.fullName.trim(), password: f.password, language: lang, ...(f.email.trim() ? { email: f.email.trim() } : {}) });
    await auth(r.accessToken);
    open(then ?? null);
  }, (e) => (e instanceof ApiError && e.status === 401 ? t('e_auth') : undefined));
  return (
    <Panel title={mode === 'login' ? t('login') : t('register')} wide={460}>
      <form className="pad form" onSubmit={form.onSubmit}>
        <div className="seg">{(['login', 'register'] as const).map((m) => <button type="button" key={m} aria-pressed={m === mode} onClick={() => setMode(m)}>{t(m)}</button>)}</div>
        <p className="dim">{t('needLoginHint')}</p>
        {mode === 'register' && <Field label={t('fullName')} name="name" autoComplete="name" required minLength={2} maxLength={120} {...on('fullName')} />}
        <Field label={t('phone')} name="phone" type="tel" autoComplete="tel" required autoFocus {...on('phone')} />
        <Field label={t('password')} name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={6} hint={mode === 'register' ? t('passHint') : undefined} {...on('password')} />
        {mode === 'register' && <Field label={t('email')} name="email" type="email" autoComplete="email" {...on('email')} />}
        {form.error}
        <button className="btn btn-l" disabled={form.busy}>{t(mode)}</button>
      </form>
    </Panel>
  );
}

export function AddressForm({ onDone }: { onDone: (a: Address) => void }) {
  const t = useT();
  const [f, setF] = useState({ title: '', city: '', street: '', apartment: '', entrance: '', floor: '' });
  const on = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const form = useSubmit(async () => onDone(await api.addAddress(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)))));
  return (
    <form className="form addr-form" onSubmit={form.onSubmit}>
      <Field label={t('addrTitle')} required maxLength={60} {...on('title')} />
      <Field label={t('city')} required minLength={2} maxLength={80} {...on('city')} />
      <Field label={t('street')} required minLength={3} maxLength={255} {...on('street')} />
      <div className="three"><Field label={t('apartment')} maxLength={20} {...on('apartment')} /><Field label={t('entrance')} maxLength={10} {...on('entrance')} /><Field label={t('floor')} maxLength={10} {...on('floor')} /></div>
      {form.error}
      <button className="btn btn-s" disabled={form.busy}>{t('addAddr')}</button>
    </form>
  );
}

function OrderCard({ o, onChange }: { o: Order; onChange: () => void }) {
  const { lang, fail, products, open, refreshProducts } = useStore();
  const t = useT();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    if (!sure) return setSure(true);
    setBusy(true);
    try {
      await api.cancelOrder(o.id);
      onChange();
      void refreshProducts(); // товар вернулся на полку
      api.me().then((user) => useStore.setState({ user }), () => {});
    } catch (e) { fail(e); }
    setBusy(false);
    setSure(false);
  };
  return (
    <details className="order">
      <summary>
        <span><b>{o.number}</b><small>{dateTime(o.createdAt)} · {t(`d_${o.deliveryType}`)}</small></span>
        <span className={`st st-${o.status}`}>{t(`s_${o.status}`)}</span><b>{money(lang, o.total)}</b>
      </summary>
      <ul>{o.items.map((i) => {
        const p = i.productId ? products.get(i.productId) : undefined;
        return <li key={i.id}>{p && <button className="pic" aria-label={pick(lang, i.name)} onClick={() => open({ kind: 'product', id: p.id })}><Thumb p={p} size={40} /></button>}<span>{pick(lang, i.name)}<small>{qty(lang, i.quantity, i.unit)} × {num(i.price)}{i.freeUnits > 0 && ` · ${t('freePieces', qty(lang, i.freeUnits, i.unit))}`}</small></span><b>{num(i.total)}</b></li>;
      })}</ul>
      <dl>
        {o.address && <><dt>{t('addresses')}</dt><dd>{[o.address.city, o.address.street, o.address.apartment].filter(Boolean).join(', ')}</dd></>}
        {o.store && <><dt>{t('d_pickup')}</dt><dd>{o.store.name}, {o.store.address}</dd></>}
        {o.scheduledAt && <><dt>{t('date')}</dt><dd>{dateTime(o.scheduledAt)}</dd></>}
        {o.comment && <><dt>{t('comment')}</dt><dd>{o.comment}</dd></>}
        <dt>{t('payment')}</dt><dd>{['click', 'payme'].includes(o.paymentMethod) ? o.paymentMethod : t(o.paymentMethod as Key)}, {t(`p_${o.paymentStatus}`)}</dd>
        {o.deliveryFee > 0 && <><dt>{t('d_delivery')}</dt><dd>{money(lang, o.deliveryFee)}</dd></>}
        {o.savings > 0 && <><dt>{t('saved')}</dt><dd>{money(lang, o.savings)}</dd></>}
        {o.bonusUsed > 0 && <><dt>{t('bonusUsed')}</dt><dd>−{money(lang, o.bonusUsed)}</dd></>}
        {o.bonusEarned > 0 && <><dt>{t('bonusEarned')}</dt><dd>+{num(o.bonusEarned)}</dd></>}
      </dl>
      {(o.status === 'new' || o.status === 'confirmed') && <button className="btn btn-s btn-q" disabled={busy} onClick={() => void cancel()}>{sure ? t('cancelSure') : t('cancelOrder')}</button>}
    </details>
  );
}

function Orders() {
  const t = useT();
  const [page, setPage] = useState(1);
  const q = useLoad(() => api.orders(page), [page]);
  return <Loaded q={q}>{(r) => r.items.length ? <>
    {r.items.map((o) => <OrderCard key={o.id} o={o} onChange={q.load} />)}
    {r.meta.totalPages > 1 && <div className="row pages"><button className="btn btn-s btn-q" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="←"><Icon name="back" size={18} /></button><span>{page} / {r.meta.totalPages}</span><button className="btn btn-s btn-q" disabled={page >= r.meta.totalPages} onClick={() => setPage(page + 1)} aria-label="→"><Icon name="arrow" size={18} /></button></div>}
  </> : <div className="empty"><b>{t('noOrders')}</b></div>}</Loaded>;
}

function Bonuses() {
  const t = useT();
  const q = useLoad(api.bonus, []);
  return <Loaded q={q}>{(b) => <>
    <div className="pluscard"><span>Korzinka <b>plus</b></span><Price value={b.balance} size={54} /><small>{t('bonusRate', b.rate)}</small></div>
    <ul className="ledger">{b.items.map((x) => <li key={x.id}><span>{t(`b_${x.type}`)}<small>{dateTime(x.createdAt)}</small></span><span className={x.amount > 0 ? 'plus' : 'minus'}><b>{x.amount > 0 ? '+' : '−'}{num(Math.abs(x.amount))}</b><small>{num(x.balanceAfter)}</small></span></li>)}</ul>
  </>}</Loaded>;
}

function Favorites() {
  const t = useT();
  const { lang, products, favorite, add, busy, open } = useStore();
  const q = useLoad(api.favorites, []);
  return <Loaded q={q}>{(list) => {
    const on = list.filter((f) => products.get(f.productId)?.isFavorite !== false);
    return on.length ? on.map(({ productId, product }) => {
      const p = products.get(productId) ?? product;
      return (
        <div className="deal" key={productId}>
          <button className="pic" aria-label={pick(lang, p.name)} onClick={() => open({ kind: 'product', id: p.id })}><Thumb p={p} /></button>
          <div><em>{pick(lang, p.promoLabel)}</em><b>{pick(lang, p.name)}</b><small>{p.stock > 0 ? p.size : t('outOfStock')}</small></div>
          <span className={`ticket mini${p.promoType === 'super_narx' ? ' is-yellow' : ''}`}><Price value={p.price} unit={p.unit} size={25} /></span>
          <button className="plus" disabled={p.stock <= 0 || busy.has(p.id)} onClick={() => void add(p.id)} aria-label={t('toCart')}><Icon name="plus" /></button>
          <button className="trash" onClick={() => void favorite(p.id)} aria-label={t('remove')}><Icon name="trash" size={20} /></button>
        </div>
      );
    }) : <div className="empty"><b>{t('noFav')}</b></div>;
  }}</Loaded>;
}

function Addresses() {
  const t = useT();
  const fail = useStore((s) => s.fail);
  const q = useLoad(api.addresses, []);
  const [n, setN] = useState(0);
  const run = (p: Promise<unknown>) => p.then(q.load, fail);
  return <Loaded q={q}>{(list) => <>
    {list.length ? list.map((a) => (
      <div className="addr" key={a.id}><div><b>{a.title}</b>{a.isDefault && <em>{t('isDefault')}</em>}<small>{[a.city, a.street, a.apartment].filter(Boolean).join(', ')}</small></div>
        {!a.isDefault && <button className="link" onClick={() => void run(api.defaultAddress(a.id))}>{t('makeDefault')}</button>}
        <button className="trash" aria-label={`${t('remove')}: ${a.title}`} onClick={() => void run(api.deleteAddress(a.id))}><Icon name="trash" size={20} /></button></div>
    )) : <p className="dim">{t('noAddr')}</p>}
    <h3>{t('addAddr')}</h3><AddressForm key={n} onDone={() => { setN(n + 1); q.load(); }} />
  </>}</Loaded>;
}

function Profile() {
  const t = useT();
  const { user, logout, toast, setSettings, lang } = useStore();
  const [name, setName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const info = useSubmit(async () => {
    useStore.setState({ user: await api.updateMe({ fullName: name.trim(), ...(email.trim() ? { email: email.trim() } : {}) }) });
    toast(t('savedOk'));
  });
  const pass = useSubmit(async () => { await api.password(cur, next); setCur(''); setNext(''); toast(t('savedOk')); },
    (e) => (e instanceof ApiError && (e.status === 400 || e.status === 401) ? e.message : undefined));
  if (!user) return null;
  return (
    <div className="form">
      <form className="form" onSubmit={info.onSubmit}>
        <Field label={t('phone')} value={user.phone} readOnly disabled />
        <Field label={t('fullName')} required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label={t('email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {info.error}<button className="btn btn-s" disabled={info.busy}>{t('save')}</button>
      </form>
      <h3>{t('language')}</h3>
      <div className="seg">{LANGS.map((l) => <button key={l} aria-pressed={l === lang} onClick={() => setSettings({ language: l })}>{LANG_NAMES[l]}</button>)}</div>
      <h3>{t('changePass')}</h3>
      <form className="form" onSubmit={pass.onSubmit}>
        <Field label={t('curPass')} type="password" autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} />
        <Field label={t('newPass')} type="password" autoComplete="new-password" required minLength={6} hint={t('passHint')} value={next} onChange={(e) => setNext(e.target.value)} />
        {pass.error}<button className="btn btn-s btn-q" disabled={pass.busy}>{t('changePass')}</button>
      </form>
      <button className="link" onClick={logout}><Icon name="door" size={18} /> {t('logout')}</button>
    </div>
  );
}

const TABS: Record<AccountTab, () => React.ReactNode> = { orders: Orders, bonus: Bonuses, favorites: Favorites, addresses: Addresses, profile: Profile };

export function AccountPanel({ tab }: { tab: AccountTab }) {
  const { user, open } = useStore();
  const t = useT();
  const View = TABS[tab];
  if (!user) return <AuthPanel />;
  return (
    <Panel title={t('account')} sub={user.fullName} wide={920}>
      <div className="account">
        <nav className="cats">{(Object.keys(TABS) as AccountTab[]).map((k) => <button key={k} aria-pressed={k === tab} onClick={() => open({ kind: 'account', tab: k })}>{t(k)}</button>)}</nav>
        <div className="pad account-main"><View key={tab} /></div>
      </div>
    </Panel>
  );
}
