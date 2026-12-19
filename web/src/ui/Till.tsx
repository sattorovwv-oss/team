import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Address, Branch, Checkout, Order, OrderPay, PayMethod, Receipt, ScaleLabel } from '../api/types';
import { glyphs, type Key, money, num, pick, qty } from '../i18n';
import { beep } from '../sound';
import { player, useStore, useT } from '../store';
import { markSold } from '../three/stock';
import { AddressForm } from './Account';
import { dateTime, ErrorBox, Field, Icon, type IconName, Loaded, Panel, Price, Thumb, useLoad } from './kit';

const PAY: [PayMethod, IconName][] = [['card', 'card'], ['cash', 'cash'], ['app', 'phone']];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function BonusRow({ max, value, onChange }: { max: number; value: number; onChange: (n: number) => void }) {
  const t = useT();
  const { user, lang } = useStore();
  const top = Math.min(max, user?.bonusBalance ?? 0);
  if (top <= 0) return null;
  return (
    <div className="bonusrow">
      <label className="check"><input type="checkbox" checked={value > 0} onChange={(e) => onChange(e.target.checked ? top : 0)} /> {t('useBonus')}</label>
      <small>{t('bonusAvailable', money(lang, user!.bonusBalance))}</small>
      {value > 0 && <input type="number" min={1} max={top} value={value} aria-label={t('useBonus')} onChange={(e) => onChange(Math.max(0, Math.min(top, Math.floor(Number(e.target.value) || 0))))} />}
    </div>
  );
}

export function CheckoutPanel() {
  const { lang, settings, open, toast, refreshUser } = useStore();
  const t = useT();
  const session = useStore((s) => s.session);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false); // идёт оплата или сверка с сервером
  const [bonus, setBonus] = useState(0);
  const run = useRef(0);
  const fast = useRef(false);
  const paid = useRef(false);
  const paper = useRef<HTMLUListElement>(null);
  const put = (s: Checkout | null) => useStore.setState({ session: s });

  /** Открывает кассу (или продолжает после сбоя) и сканирует строки по одной. */
  const scan = useCallback(async (from: Checkout | null) => {
    const me = ++run.current;
    const live = () => me === run.current;
    setError(null);
    setBusy(true);
    try {
      // После сбоя связи строка могла успеть отсканироваться — берём состояние с сервера.
      let s = from ? await api.checkoutState(from.id) : await api.checkout();
      let ours = !from; // сессию открыл этот вызов: если окно уже закрыли, её надо отменить
      if (live() && s.status === 'paid') {
        // Оплата прошла, до нас не дошёл только ответ.
        paid.current = true;
        toast(t('thanks'));
        open({ kind: 'account', tab: 'orders' });
        return void refreshUser().catch(() => {});
      }
      if (live() && s.status === 'cancelled') {
        // Кассу открыли заново в другом окне или в приложении.
        s = await api.checkout();
        ours = true;
      }
      if (!live()) { if (ours) void api.cancelCheckout(s.id).catch(() => {}); return; }
      put(s);
      setBusy(false);
      await wait(700);
      while (live() && s.scannedCount < s.positions) {
        s = fast.current ? await api.scanAll(s.id) : (await api.scan(s.id)).session;
        if (!live()) return;
        put(s);
        beep('scan', useStore.getState().settings);
        await wait(380);
      }
    } catch (e) { if (live()) { setError(e); setBusy(false); } }
  }, []);

  useEffect(() => {
    void scan(null);
    return () => {
      run.current++;
      const s = useStore.getState().session;
      put(null);
      if (s && !paid.current) void api.cancelCheckout(s.id).catch(() => {});
    };
  }, [scan]);
  useEffect(() => { paper.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [session?.scannedCount]);

  const ready = !!session && session.scannedCount === session.positions;
  const pay = async (m: PayMethod) => {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const receipt = await api.pay(session.id, m, bonus);
      paid.current = true;
      beep('paid', settings);
      const st = useStore.getState();
      if (st.user) useStore.setState({ user: { ...st.user, bonusBalance: receipt.bonusBalance } });
      markSold();
      st.open({ kind: 'receipt', receipt });
      void st.refreshCart().catch(() => {});
      void st.refreshProducts();
    } catch (e) {
      setError(e);
      if (e instanceof ApiError && e.status === 400) void useStore.getState().refreshProducts();
      setBusy(false);
    }
  };
  const lines = session?.items.filter((l) => l.scanned) ?? [];
  return (
    <Panel side dark title={t('till')} foot={
      <div className="paybox" aria-busy={!ready}>
        {error ? <><ErrorBox error={error} retry={() => void scan(session)} /><button className="link" onClick={() => open({ kind: 'cart' })}><Icon name="back" size={18} /> {t('cart')}</button></> : null}
        <h3>{t('howPay')}</h3>
        {ready && <BonusRow max={session.subtotal} value={bonus} onChange={setBonus} />}
        <div className="pays">{PAY.map(([m, i]) => <button key={m} className="pay" disabled={!ready || busy} onClick={() => void pay(m)}><Icon name={i} size={28} />{t(m)}</button>)}</div>
        <div className="demo"><b>{t('demo')}</b><span>{t('demoHint')}</span></div>
      </div>
    }>
      <div className="display"><div><span>{t('total')}</span><span>{session ? `${session.scannedCount} / ${session.positions}` : ''}</span></div><b>{num(session?.runningTotal ?? 0)} <small>{money(lang, 0).slice(2)}</small></b></div>
      <div className="paper">
        <p className="paper-state" role="status">{session ? (ready ? (session.savings > 0 ? `${t('saved')}: ${money(lang, session.savings)}` : '') : t('scanning')) : !error && t('tillBusy')}
          {session && !ready && !error && <button className="link" onClick={() => { fast.current = true; }}>{t('scanAll')}</button>}</p>
        <ul ref={paper}>{lines.map((l) => (
          <li key={l.productId}><span>{pick(lang, l.name)}</span><div><span>{qty(lang, l.quantity, l.unit)} × {num(l.price)}</span><b>{num(l.total)}</b></div>{l.freeUnits > 0 && <em>{t('freePieces', qty(lang, l.freeUnits, l.unit))}</em>}</li>
        ))}</ul>
      </div>
    </Panel>
  );
}

/** Штрихкод из номера чека: рисунок, не код для сканера. */
const Bars = ({ text }: { text: string }) => (
  <div className="bars" aria-hidden>{[...text].flatMap((c, i) => [1, 2, 4, 8].map((b) => <i key={`${i}${b}`} style={{ width: c.charCodeAt(0) & b ? 3 : 1, marginRight: (c.charCodeAt(0) + b) % 3 + 1 }} />))}</div>
);

export function ReceiptPanel({ receipt: r }: { receipt: Receipt }) {
  const { lang, open, layout } = useStore();
  const t = useT();
  const again = () => {
    if (layout) player.teleport = { ...layout.spawn };
    // Тележку или корзинку оставили у кассы: новую покупку начинаем с пустыми руками
    useStore.setState({ carry: 'none', trolley: false, left: null });
    open(null);
    useStore.getState().showCarriers();
  };
  return (
    <div className="veil receipt-veil" role="dialog" aria-modal aria-label={t('receipt')}>
      <div className="receipt-wrap">
        <div className="receipt">
          <h2>Тоҷикистон</h2><p>Супермаркет 3D</p><span className="stamp">DEMO</span>
          <hr /><div><span>{t('receipt')} {r.number}</span></div><div><span>{t('date')}</span><span>{dateTime(r.paidAt)}</span></div>
          <hr />{r.items.map((l, i) => <div className="r-item" key={i}><b>{pick(lang, l.name)}</b><div><span>{qty(lang, l.quantity, l.unit)} × {num(l.price)}</span><span>{num(l.total)}</span></div></div>)}
          <hr />
          {r.savings > 0 && <div><span>{t('saved')}</span><span>{num(r.savings)}</span></div>}
          {r.bonusUsed > 0 && <div><span>{t('bonusUsed')}</span><span>−{num(r.bonusUsed)}</span></div>}
          <div className="r-total"><b>{t('total').toUpperCase()}</b><b>{money(lang, r.total)}</b></div>
          <div><span>{t('payment')}</span><span>{t(r.paymentMethod)}</span></div>
          <div><span>{t('bonusEarned')}</span><span>+{num(r.bonusEarned)}</span></div>
          <div><span>{t('bonusBalance')}</span><span>{num(r.bonusBalance)}</span></div>
          <hr /><p><b>{t('notFiscal')}</b></p><p>{t('demo')}</p><Bars text={r.number} /><p>{t('thanks')}</p>
        </div>
      </div>
      <div className="receipt-side">
        <h2>{t('thanks')}</h2>
        <button className="btn btn-l" autoFocus onClick={again}><Icon name="door" /> {t('newShopping')}</button>
        <button className="btn btn-q" onClick={() => window.print()}><Icon name="print" /> {t('print')}</button>
        <button className="link" onClick={() => open({ kind: 'account', tab: 'orders' })}>{t('myOrders')}</button>
      </div>
    </div>
  );
}

export function ScalePanel({ productId }: { productId?: number }) {
  const { products, lang, fail, toast, settings, user, open } = useStore();
  const t = useT();
  const list = [...products.values()].filter((p) => p.unit === 'kg');
  const [id, setId] = useState(productId ?? 0);
  const p = products.get(id);
  const [kg, setKg] = useState(p?.weightStep ?? 0.5);
  const [label, setLabel] = useState<ScaleLabel | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [again, setAgain] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  // На телефоне весы стоят под списком — показываем их, как только товар выбран.
  useEffect(() => { if (id) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [id, label]);

  // Цену и код наклейки считает сервер, сайт только показывает.
  useEffect(() => {
    setLabel(null);
    setError(null);
    if (!id || !user) return;
    let live = true;
    const h = setTimeout(() => api.weigh(id, kg, false).then((r) => live && setLabel(r.label), (e) => live && setError(e)), 200);
    return () => { live = false; clearTimeout(h); };
  }, [id, kg, user, again]);

  const put = async () => {
    setBusy(true);
    try {
      const r = await api.weigh(id, kg, true);
      if (r.cart) useStore.setState({ cart: r.cart });
      beep('take', settings);
      toast(pick(lang, p!.name), { delta: `+${qty(lang, kg, 'kg')}` });
      setId(0);
    } catch (e) { fail(e); }
    setBusy(false);
  };
  return (
    <Panel title={t('weigh')} sub={t('weighHint')} wide={880}>
      <div className="scale">
        <div className="scale-list">{list.map((x) => <button key={x.id} aria-pressed={x.id === id} disabled={x.stock <= 0} onClick={() => { setId(x.id); setKg(x.weightStep); }}><Thumb p={x} size={72} /><span>{pick(lang, x.name)}</span><small>{num(x.price)}</small></button>)}</div>
        <div className="scale-box" ref={box}>
          <div className="display"><div><span>{t('weight')}</span><span>{p ? pick(lang, p.name) : ''}</span></div><b>{p ? qty(lang, kg, 'kg') : '0'}</b></div>
          {p && user && <>
            <input type="range" aria-label={t('weight')} min={p.weightStep} max={Math.max(p.weightStep, Math.min(10, Math.floor(p.stock / p.weightStep) * p.weightStep))} step={p.weightStep} value={kg} onChange={(e) => setKg(Number(e.target.value))} />
            {error ? <ErrorBox error={error} retry={() => setAgain(again + 1)} /> : (
              <div className={`sticker${label ? '' : ' is-wait'}`}>
                <b>{pick(lang, p.name)}</b>
                <div><span>{t('pricePerKg')}</span><span>{label ? num(label.pricePerKg) : '…'}</span></div>
                {!!label?.savings && <div className="save"><span>{t('saved')}</span><span>{num(label.savings)}</span></div>}
                <div className="big"><span>{t('total')}</span><span>{label ? money(lang, label.total) : '…'}</span></div>
                <Bars text={label?.code ?? '0'} /><small>{label?.code}</small>
              </div>
            )}
            <button className="btn btn-l" disabled={!label || busy} onClick={() => void put()}><Icon name="basket" /> {t('toCart')}</button>
          </>}
          {!user && <><p>{t('needLoginHint')}</p><button className="btn" onClick={() => open({ kind: 'auth', then: { kind: 'scale', productId: id || undefined } })}>{t('login')}</button></>}
        </div>
      </div>
    </Panel>
  );
}

const ORDER_PAY: [OrderPay, string | null][] = [['cash', null], ['card', null], ['app', null], ['click', 'Click'], ['payme', 'Payme']];

export function OrderPanel() {
  const { cart, lang, user, open, toast, refreshCart, refreshProducts } = useStore();
  const t = useT();
  const [type, setType] = useState<'delivery' | 'pickup'>('delivery');
  const addresses = useLoad<Address[]>(api.addresses, []);
  const stores = useLoad<Branch[]>(api.stores, []);
  const [addressId, setAddress] = useState(0);
  const [storeId, setStore] = useState(0);
  const [adding, setAdding] = useState(false);
  const [method, setMethod] = useState<OrderPay>('cash');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [comment, setComment] = useState('');
  const [when, setWhen] = useState('');
  const [bonus, setBonus] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { const a = addresses.data; if (a?.length && !a.some((x) => x.id === addressId)) setAddress((a.find((x) => x.isDefault) ?? a[0]).id); }, [addresses.data, addressId]);

  const s = cart?.summary;
  if (!s?.positions) return <Panel side title={t('order')}><div className="pad"><b>{t('cartEmpty')}</b></div></Panel>;
  // Обе суммы приходят с сервера: с доставкой — total, без неё — subtotal.
  const gross = type === 'delivery' ? s.total : s.subtotal;
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const o: Order = await api.createOrder({
        deliveryType: type, paymentMethod: method, contactPhone: phone.replace(/[\s()-]/g, ''),
        ...(type === 'delivery' ? { addressId } : { storeId }), ...(comment.trim() ? { comment: comment.trim() } : {}),
        ...(when ? { scheduledAt: new Date(when).toISOString() } : {}), ...(bonus ? { useBonus: Math.min(bonus, gross) } : {}),
      });
      beep('paid', useStore.getState().settings);
      toast(t('orderPlaced', o.number));
      api.me().then((u) => useStore.setState({ user: u }), () => {});
      markSold();
      void refreshCart().catch(() => {});
      void refreshProducts();
      open({ kind: 'account', tab: 'orders' });
    } catch (e) { setError(e); setBusy(false); }
  };
  return (
    <Panel side title={t('order')} sub={t('nItems', s.units)} foot={
      <div className="sumbox">
        <div className="line"><span>{t('goods')}</span><span>{money(lang, s.subtotal)}</span></div>
        {type === 'delivery' && <div className="line"><span>{t('d_delivery')}<small> {s.deliveryFee > 0 && t('freeFrom', money(lang, s.freeDeliveryFrom))}</small></span><span>{s.deliveryFee ? money(lang, s.deliveryFee) : t('free')}</span></div>}
        <div className="line total"><span>{t('total')}</span><Price total value={gross} size={40} /></div>
        {bonus > 0 && <div className="line save"><span>{t('bonusUsed')}</span><b>−{money(lang, Math.min(bonus, gross))}</b></div>}
        {error ? <ErrorBox error={error} retry={() => void send()} /> : null}
        <button className="btn btn-l" disabled={busy || (type === 'delivery' ? !addressId : !storeId)} onClick={() => void send()}>{t('placeOrder')} <Icon name="arrow" /></button>
      </div>
    }>
      <div className="pad form">
        <div className="seg">{(['delivery', 'pickup'] as const).map((d) => <button key={d} aria-pressed={d === type} onClick={() => { setType(d); setBonus(0); }}>{t(`d_${d}`)}</button>)}</div>
        {type === 'delivery' ? <>
          <h3>{t('chooseAddr')}</h3>
          <Loaded q={addresses}>{(list) => <>
            {list.map((a) => <label key={a.id} className="opt"><input type="radio" name="addr" checked={a.id === addressId} onChange={() => setAddress(a.id)} /><span><b>{glyphs(a.title)}</b><small>{glyphs([a.city, a.street, a.apartment].filter(Boolean).join(', '))}</small></span></label>)}
            {adding || !list.length ? <AddressForm onDone={(a) => { setAdding(false); setAddress(a.id); addresses.load(); }} /> : <button className="link" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> {t('addAddr')}</button>}
          </>}</Loaded>
        </> : <>
          <h3>{t('chooseStore')}</h3>
          <Loaded q={stores}>{(list) => list.filter((b) => b.hasPickup).map((b) => <label key={b.id} className="opt"><input type="radio" name="store" checked={b.id === storeId} onChange={() => setStore(b.id)} /><span><b>{glyphs(b.name)}</b><small>{glyphs(`${b.city}, ${b.address}`)} · {b.isOpen24h ? t('open24') : `${b.openTime}–${b.closeTime}`}</small></span></label>)}</Loaded>
        </>}
        <h3>{t('payment')}</h3>
        <div className="chips">{ORDER_PAY.map(([m, n]) => <button key={m} aria-pressed={m === method} onClick={() => setMethod(m)}>{n ?? t(m as Key)}</button>)}</div>
        <BonusRow max={gross} value={bonus} onChange={setBonus} />
        <Field label={t('contactPhone')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Field label={t('when')} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        <Field label={t('comment')} value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} />
        <div className="demo"><b>{t('demo')}</b></div>
      </div>
    </Panel>
  );
}
