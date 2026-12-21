import { create } from 'zustand';
import { api, ApiError, hasToken, setToken, setUnauthorizedHandler } from './api/client';
import type { Banner, Cart, Category, Checkout, Lang, Product, Receipt, Settings, StoreMap, User } from './api/types';
import { savedHero } from './heroes';
import { guest } from './guest';
import { type Key, LANGS, pick, qty, translate } from './i18n';
import { beep, coffeeSound } from './sound';
import { buildLayout, type Layout, type Vec2 } from './three/layout';

export type AccountTab = 'orders' | 'bonus' | 'favorites' | 'addresses' | 'profile';
export type Filter = 'deals' | 'new' | 'all' | number;
export type Panel =
  | { kind: 'search'; filter?: Filter } | { kind: 'cart' } | { kind: 'map' } | { kind: 'settings' } | { kind: 'scale'; productId?: number }
  | { kind: 'checkout' } | { kind: 'receipt'; receipt: Receipt } | { kind: 'product'; id: number } | { kind: 'order' }
  | { kind: 'chat'; id: string } | { kind: 'auth'; then?: Panel } | { kind: 'account'; tab: AccountTab };
export interface Route { name: string; points: Vec2[]; goal: Vec2 }
export type Focus = { kind: 'product'; id: number } | { kind: 'door'; key: string; open: boolean } | { kind: 'till' } | { kind: 'scale' } | { kind: 'carts' } | { kind: 'baskets' } | { kind: 'left' } | { kind: 'cups' } | { kind: 'machine' } | { kind: 'lids' } | null;
/** Чем покупатель носит товар: пока ничего не взял, брать с полок нельзя. */
export type Carry = 'none' | 'cart' | 'basket';
/** Тележка или корзинка, которую покупатель поставил на пол: стоит там с товаром, пока её не возьмут снова. */
export type Left = { kind: 'cart' | 'basket'; x: number; z: number; yaw: number } | null;
/** Где сейчас стоит своя тележка: пишет её 3D-модель каждый кадр. */
export const cartAt = { x: 0, z: 0, a: 0 };
/** Стакан кофе: пустой в руке → на машине → наливается → готов → в руке горячий → с крышкой. level — сколько кофе, 0…1. */
export type CupStage = 'none' | 'hand' | 'placed' | 'pouring' | 'ready' | 'hot' | 'lid';
/** Глоток идёт сейчас: время начала по часам страницы. Анимацию руки читает 3D-сцена. */
export const sip = { at: -10 };
export const SIP = 1.8;
/** После скольких выпитых стаканов кофе покупатель ходит и бегает быстрее, во сколько раз и сколько это длится, мс. */
export const BOOST_CUPS = 5;
export const BOOST = 1.5;
export const BOOST_TIME = 60_000;
export interface Toast { id: number; text: string; bad?: boolean; delta?: string; from?: string }

/** Позиция игрока меняется каждый кадр, поэтому живёт вне React. */
export const player = {
  x: 0, z: 0, yaw: 0, pitch: 0,
  /** Куда повёрнут сам покупатель с тележкой. Глазами — туда же, куда взгляд; со спины — туда, куда идёт. */
  heading: 0,
  /** Насколько тележка отъехала вбок от направления покупателя, рад: + влево, − вправо. */
  swing: 0,
  teleport: null as null | { x: number; z: number; yaw: number; pitch?: number },
};

const GUEST: Settings = { language: 'uz', volume: 70, music: true, mouseSensitivity: 100, invertY: false, cameraShake: true, graphicsQuality: 'medium' };
const LOCAL = 'korzinka.settings';
function localSettings(): Settings {
  try { return { ...GUEST, ...JSON.parse(localStorage.getItem(LOCAL) || '{}') }; } catch { return GUEST; }
}

interface State {
  lang: Lang; settings: Settings; user: User | null;
  status: 'loading' | 'ready' | 'error'; loadError: unknown;
  map: StoreMap | null; layout: Layout | null; products: Map<number, Product>; categories: Category[]; banners: Banner[];
  /** Уже взято с полки, но сервер ещё не ответил: товар → количество. */
  pending: Map<number, number>;
  cart: Cart | null; busy: Set<number>; entered: boolean; hero: number; panel: Panel | null; focus: Focus; route: Route | null;
  toasts: Toast[]; zone: number | null; trolley: boolean; carry: Carry; left: Left; locked: boolean;
  takeCarrier(kind: 'cart' | 'basket'): void; showCarriers(): void;
  /** Поставить свою тележку или корзинку на пол; если руки пустые — взять её обратно, когда она рядом. */
  putDown(): void; pickUp(): void;
  /** cups — сколько стаканов выпито до дна к следующему ускорению; boost — когда ускорение кончится (по performance.now), 0 — его нет. */
  cup: CupStage; coffee: number; cups: number; boost: number; coffeeStep(): void; drink(): void;
  /** Открытая сессия кассы: её строки лежат на ленте в 3D. */
  session: Checkout | null;
  load(): Promise<void>; refreshProducts(): Promise<void>; refreshCart(): Promise<void>; refreshUser(): Promise<void>;
  open(p: Panel | null): void; setSettings(s: Partial<Settings>): void;
  auth(token: string): Promise<void>; logout(): void;
  add(id: number, quantity?: number): Promise<void>; putBack(id: number): Promise<void>;
  setQty(id: number, q: number): Promise<void>; clearCart(): Promise<void>; favorite(id: number): Promise<void>;
  toast(text: string, opt?: { bad?: boolean; delta?: string; from?: string }): void; fail(e: unknown): void;
  routeTo(goal: Vec2, name: string): void; routeToProduct(id: number): Promise<void>; routeToTill(): void; goToTill(): void;
}

let toastId = 0;
let settingsTimer = 0;
let pendingSettings: Partial<Settings> = {};
// Запросы к корзине идут строго по очереди: иначе старый ответ перезапишет новый.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<R>(fn: () => Promise<R>): Promise<R> {
  const p = queue.then(fn, fn);
  queue = p.catch(() => {});
  return p;
}

/** Сервер пишет ошибки по-английски и без кодов (API_REQUESTS.md, п. 4), поэтому узнаём их по тексту. */
const KNOWN: [RegExp, Key][] = [
  [/only ([\d.]+)(?: kg)? left/i, 'e_stock'], [/not enough bonus: balance (\d+)/i, 'e_bonus'], [/no longer sold/i, 'e_gone'], [/cart is empty/i, 'cartEmpty'],
  [/checkout is already/i, 'e_till'], [/cannot be cancelled/i, 'e_noCancel'], [/wrong phone or password/i, 'e_auth'], [/account is blocked/i, 'e_blocked'],
  [/current password/i, 'e_pass'], [/phone must/i, 'e_phone'], [/email must/i, 'e_email'],
];
export function errorText(lang: Lang, e: unknown): string {
  if (!(e instanceof ApiError)) { console.error(e); return translate(lang, 'e_server'); }
  if (e.status === 0) return translate(lang, 'noNet');
  if (e.status >= 500) return translate(lang, 'e_server');
  for (const [re, key] of KNOWN) {
    const m = re.exec(e.message);
    if (m) return translate(lang, key, m[1]);
  }
  if (e.status === 401) return translate(lang, 'e_session');
  if (e.status === 409) return translate(lang, 'e_exists');
  return e.message;
}

const placement = (ps: Iterable<Product>) => [...ps].map((p) => `${p.id}:${p.sectionId}:${p.shelf}`).sort().join();

const round3 = (n: number) => Math.round(n * 1000) / 1000;
/** Сколько товара в корзине вместе с тем, что ещё отправляется. */
export const inCart = (s: Pick<State, 'cart' | 'pending'>, id: number) => round3((s.cart?.items.find((l) => l.productId === id)?.quantity ?? 0) + (s.pending.get(id) ?? 0));

export const useStore = create<State>((set, get) => {
  const cartCall = async (id: number, fn: () => Promise<Cart>) => {
    set((s) => ({ busy: new Set(s.busy).add(id) }));
    try {
      set({ cart: await inOrder(fn) });
      return true;
    } catch (e) {
      get().fail(e);
      if (e instanceof ApiError && e.status === 400) void get().refreshProducts();
      return false;
    } finally {
      set((s) => { const busy = new Set(s.busy); busy.delete(id); return { busy }; });
    }
  };
  // Без входа корзина лежит в браузере, после входа — на сервере.
  const local = (change: () => void) => { change(); return Promise.resolve(guest.cart(get().products)); };
  const remote = {
    add: (id: number, q: number) => (get().user ? api.addToCart(id, q) : local(() => guest.add(id, q))),
    set: (id: number, q: number) => (get().user ? (q > 0 ? api.setQuantity(id, q) : api.removeFromCart(id)) : local(() => guest.set(id, q))),
    clear: () => (get().user ? api.clearCart() : local(() => guest.clear())),
  };
  const sending = new Set<number>();
  const addPending = (s: State, id: number, q: number) => {
    const pending = new Map(s.pending);
    const n = round3((pending.get(id) ?? 0) + q);
    if (n > 0) pending.set(id, n); else pending.delete(id);
    return pending;
  };
  const needUser = (then?: Panel) => {
    if (get().user) return false;
    get().open({ kind: 'auth', then });
    return true;
  };

  return {
    lang: localSettings().language, settings: localSettings(), user: null, status: 'loading', loadError: null,
    map: null, layout: null, products: new Map(), categories: [], banners: [], cart: null, pending: new Map(), busy: new Set(),
    entered: false, hero: savedHero(), panel: null, focus: null, route: null, toasts: [], zone: null, trolley: false, carry: 'none', left: null, cup: 'none', coffee: 0, cups: 0, boost: 0, locked: false, session: null,

    async load() {
      set({ status: 'loading', loadError: null });
      try {
        const [map, products, categories] = await Promise.all([api.sections(), api.products(), api.categories()]);
        const layout = buildLayout(map, products);
        player.teleport = { ...layout.spawn };
        set({ map, categories, layout, products: new Map(products.map((p) => [p.id, p])), status: 'ready' });
      } catch (e) {
        set({ status: 'error', loadError: e });
        return;
      }
      api.banners().then((banners) => set({ banners }), () => {});
      if (hasToken()) {
        await get().refreshUser().catch((e) => { if (!(e instanceof ApiError && e.status === 401)) get().fail(e); });
      }
      if (!get().user && guest.lines().length) await get().refreshCart();
    },
    async refreshProducts() {
      const list = await api.products().catch(() => null);
      const { map, layout, products } = get();
      if (!list || !map) return;
      // Расстановку пересчитываем, только если товар переставили, добавили или сняли.
      const same = placement(products.values()) === placement(list);
      // Неизменившиеся товары оставляем теми же объектами: 3D не перерисовывает их зря.
      const fresh = list.map((p) => { const old = products.get(p.id); return old && JSON.stringify(old) === JSON.stringify(p) ? old : p; });
      set({ products: new Map(fresh.map((p) => [p.id, p])), layout: same ? layout : buildLayout(map, list) });
    },
    async refreshCart() { set({ cart: get().user ? await inOrder(api.cart) : guest.cart(get().products) }); },
    async refreshUser() {
      const [user, settings] = await Promise.all([api.me(), api.settings()]);
      set({ user, settings, lang: settings.language });
      localStorage.setItem(LOCAL, JSON.stringify(settings));
      await Promise.all([get().refreshCart(), get().refreshProducts()]);
    },

    open(panel) {
      if (panel && document.pointerLockElement) document.exitPointerLock();
      set({ panel });
    },
    setSettings(patch) {
      const settings = { ...get().settings, ...patch };
      set({ settings, lang: settings.language });
      localStorage.setItem(LOCAL, JSON.stringify(settings));
      if (!get().user) return;
      pendingSettings = { ...pendingSettings, ...patch };
      clearTimeout(settingsTimer);
      settingsTimer = window.setTimeout(() => {
        const body = pendingSettings;
        pendingSettings = {};
        if (get().user) api.updateSettings(body).catch((e) => get().fail(e));
      }, 500);
    },
    async auth(token) {
      setToken(token);
      // Набранное до входа переносим в аккаунт. Если какой-то товар уже раскупили, остальные всё равно переедут.
      const lines = [...guest.lines()];
      let lost: unknown;
      for (const [id, q] of lines) await inOrder(() => api.addToCart(id, q)).catch((e) => { lost = e; });
      guest.clear();
      await get().refreshUser();
      if (lost) get().fail(lost);
    },
    logout() {
      setToken(null);
      set({ user: null, cart: null, pending: new Map(), panel: null });
      void get().refreshProducts();
    },

    takeCarrier(kind) {
      const s = get();
      if (s.carry === kind) return;
      player.swing = 0;
      set({ carry: kind, trolley: kind === 'cart', left: null, route: s.route?.name === translate(s.lang, 'carriers') ? null : s.route });
      beep('take', s.settings);
      s.toast(translate(s.lang, kind === 'cart' ? 'tookCart' : 'tookBasket'));
    },
    coffeeStep() {
      const s = get(); const f = s.focus?.kind;
      if (f === 'cups' && s.cup === 'none') { set({ cup: 'hand', coffee: 0 }); coffeeSound('cup', s.settings); }
      else if (f === 'machine' && s.cup === 'hand') { set({ cup: 'placed' }); coffeeSound('cup', s.settings); }
      else if (f === 'machine' && s.cup === 'placed') {
        set({ cup: 'pouring' }); coffeeSound('button', s.settings); setTimeout(() => coffeeSound('pour', get().settings), 120);
        setTimeout(() => { if (get().cup === 'pouring') set({ cup: 'ready', coffee: 1 }); }, 3500);
      } else if (f === 'machine' && s.cup === 'ready') { set({ cup: 'hot' }); coffeeSound('cup', s.settings); }
      else if (f === 'lids' && s.cup === 'hot') { set({ cup: 'lid' }); coffeeSound('lid', s.settings); }
    },
    drink() {
      const s = get(); const now = performance.now() / 1000;
      if ((s.cup !== 'hot' && s.cup !== 'lid') || s.coffee <= 0 || now - sip.at < SIP) return;
      sip.at = now;
      // Глоток в середине движения руки, кофе убавляется в тот же миг
      setTimeout(() => { coffeeSound('sip', get().settings); set((x) => ({ coffee: Math.max(0, +(x.coffee - 0.17).toFixed(2)) })); }, 650);
      setTimeout(() => { if (get().coffee <= 0.001 && (get().cup === 'hot' || get().cup === 'lid')) {
        const cups = get().cups + 1;
        const full = cups >= BOOST_CUPS;
        set({ cup: 'none', coffee: 0, cups: full ? 0 : cups });
        get().toast(translate(get().lang, full ? 'coffeeBoost' : 'coffeeDone'));
        if (!full) return;
        const boost = performance.now() + BOOST_TIME;
        set({ boost });
        setTimeout(() => { if (get().boost === boost) set({ boost: 0 }); }, BOOST_TIME);
      } }, SIP * 1000 + 100);
    },
    putDown() {
      const s = get();
      if (s.carry === 'none') {
        if (s.left && Math.hypot(s.left.x - player.x, s.left.z - player.z) < 2.6) s.pickUp();
        return;
      }
      let spot: NonNullable<Left>;
      if (s.carry === 'cart') spot = { kind: 'cart', x: cartAt.x, z: cartAt.z, yaw: cartAt.a };
      else {
        // Корзинку ставим на пол чуть впереди справа; если там полка — прямо у ног
        const y = player.heading; // куда повёрнут сам покупатель (со спины — не туда, куда смотрит камера)
        const at = (f: number, r: number) => ({ x: player.x - Math.sin(y) * f + Math.cos(y) * r, z: player.z - Math.cos(y) * f - Math.sin(y) * r });
        let p = at(0.55, 0.22);
        if (s.layout?.blocked(p.x, p.z)) p = at(0.3, 0);
        spot = { kind: 'basket', ...p, yaw: y };
      }
      set({ carry: 'none', trolley: false, left: spot });
      beep('take', s.settings);
      s.toast(translate(s.lang, spot.kind === 'cart' ? 'leftCart' : 'leftBasket'));
    },
    pickUp() {
      const s = get();
      if (!s.left || s.carry !== 'none') return;
      const kind = s.left.kind;
      if (kind === 'cart') { player.swing = 0; cartAt.x = s.left.x; cartAt.z = s.left.z; cartAt.a = s.left.yaw; }
      set({ carry: kind, trolley: kind === 'cart', left: null });
      beep('take', s.settings);
      s.toast(translate(s.lang, kind === 'cart' ? 'tookCart' : 'tookBasket'));
    },
    showCarriers() {
      const { layout, lang } = get();
      if (layout?.carriers) get().routeTo(layout.carriers.cart, translate(lang, 'carriers'));
    },

    async add(id, quantity) {
      const p = get().products.get(id);
      if (!p) return;
      if (get().carry === 'none') {
        const l = get().left;
        // Своя тележка стоит в зале: ведём к ней, а не к стойке у входа
        if (l) { get().toast(translate(get().lang, l.kind === 'cart' ? 'needLeftCart' : 'needLeftBasket'), { bad: true }); get().routeTo({ x: l.x, z: l.z }, translate(get().lang, l.kind === 'cart' ? 'yourCart' : 'yourBasket')); return; }
        get().toast(translate(get().lang, 'needCarrier'), { bad: true }); get().showCarriers(); return;
      }
      const q = quantity ?? p.weightStep;
      const left = round3(p.stock - inCart(get(), id));
      if (q > left) return get().toast(translate(get().lang, 'e_stock', Math.max(0, left)), { bad: true });
      // Товар сразу летит в тележку. Пока сервер отвечает, новые нажатия копятся и уходят одним запросом.
      set((s) => ({ pending: addPending(s, id, q) }));
      beep('take', get().settings);
      if (sending.has(id)) return;
      sending.add(id);
      try {
        for (let n = get().pending.get(id); n; n = get().pending.get(id)) {
          const part = n;
          const cart = await inOrder(() => remote.add(id, part));
          set((s) => ({ cart, pending: addPending(s, id, -part) }));
          get().toast(pick(get().lang, p.name), { delta: `+${qty(get().lang, part, p.unit)}` });
        }
      } catch (e) {
        set((s) => ({ pending: addPending(s, id, -Infinity) }));
        get().fail(e);
        if (e instanceof ApiError && e.status === 400) void get().refreshProducts();
      } finally { sending.delete(id); }
    },
    async putBack(id) {
      const p = get().products.get(id);
      const line = get().cart?.items.find((l) => l.productId === id);
      if (!p || !line || get().busy.has(id) || sending.has(id)) return;
      const left = Math.round((line.quantity - p.weightStep) * 1000) / 1000;
      if (await cartCall(id, () => remote.set(id, left))) {
        const { lang, settings, toast } = get();
        beep('back', settings);
        toast(pick(lang, p.name), { delta: `−${qty(lang, p.weightStep, p.unit)}` });
      }
    },
    async setQty(id, q) { await cartCall(id, () => remote.set(id, q)); },
    async clearCart() { try { set({ cart: await inOrder(remote.clear) }); } catch (e) { get().fail(e); } },

    async favorite(id) {
      const p = get().products.get(id);
      if (!p || needUser({ kind: 'product', id })) return;
      const put = (isFavorite: boolean) => set((s) => {
        const products = new Map(s.products);
        products.set(id, { ...(products.get(id) ?? p), isFavorite });
        return { products };
      });
      put(!p.isFavorite);
      try { await api.setFavorite(id, !p.isFavorite); } catch (e) { put(!!p.isFavorite); get().fail(e); }
    },
    toast(text, opt = {}) {
      const id = ++toastId;
      set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, ...opt }] }));
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), opt.from ? 7000 : opt.bad ? 5000 : 2400);
    },
    fail(e) { get().toast(errorText(get().lang, e), { bad: true }); },

    routeTo(goal, name) {
      const { layout } = get();
      if (!layout) return;
      const points = layout.path(player, goal);
      set({ route: points.length ? { name, points, goal } : null, panel: null });
    },
    async routeToProduct(id) {
      const { products, layout, lang, routeTo, fail } = get();
      const p = products.get(id);
      if (!p || !layout) return;
      const near = layout.access(id, player);
      if (near) return routeTo(near, pick(lang, p.name));
      try {
        // Товар не стоит ни на одной полке зала — спросим у сервера, где он.
        const loc = await api.location(id);
        if (loc.target) routeTo({ x: loc.target.x, z: loc.target.y }, pick(lang, p.name));
      } catch (e) { fail(e); }
    },
    routeToTill() {
      const { layout, lang, routeTo } = get();
      if (layout?.till) routeTo(layout.till, translate(lang, 'till'));
    },
    goToTill() {
      const { layout, cart, lang, toast, open } = get();
      if (needUser({ kind: 'cart' })) return;
      if (!cart?.items.length) return toast(translate(lang, 'cartEmpty'), { bad: true });
      if (layout?.till) player.teleport = { ...layout.till };
      set({ route: null });
      open({ kind: 'checkout' });
    },
  };
});

setUnauthorizedHandler(() => {
  const s = useStore.getState();
  setToken(null);
  useStore.setState({ user: null, cart: null, pending: new Map() });
  s.open({ kind: 'auth' });
  s.toast(translate(s.lang, 'e_session'), { bad: true });
});

export function useT() {
  const lang = useStore((s) => s.lang);
  return (k: Key, n?: string | number) => translate(lang, k, n);
}
export const nextLang = (l: Lang) => LANGS[(LANGS.indexOf(l) + 1) % LANGS.length];
