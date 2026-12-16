import { create } from 'zustand';
import { api, ApiError, hasToken, setToken, setUnauthorizedHandler } from './api/client';
import type { Banner, Cart, Category, Checkout, Lang, Product, Receipt, Settings, StoreMap, User } from './api/types';
import { type Key, LANGS, pick, qty, translate } from './i18n';
import { beep } from './sound';
import { buildLayout, type Layout, type Vec2 } from './three/layout';

export type AccountTab = 'orders' | 'bonus' | 'favorites' | 'addresses' | 'profile';
export type Filter = 'deals' | 'new' | 'all' | number;
export type Panel =
  | { kind: 'search'; filter?: Filter } | { kind: 'cart' } | { kind: 'map' } | { kind: 'settings' } | { kind: 'scale'; productId?: number }
  | { kind: 'checkout' } | { kind: 'receipt'; receipt: Receipt } | { kind: 'product'; id: number } | { kind: 'order' }
  | { kind: 'auth'; then?: Panel } | { kind: 'account'; tab: AccountTab };
export interface Route { name: string; points: Vec2[]; goal: Vec2 }
export type Focus = { kind: 'product'; id: number } | { kind: 'till' } | { kind: 'scale' } | null;
export interface Toast { id: number; text: string; bad?: boolean; delta?: string }

/** Позиция игрока меняется каждый кадр, поэтому живёт вне React. */
export const player = {
  x: 0, z: 0, yaw: 0, pitch: 0,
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
  cart: Cart | null; busy: Set<number>; entered: boolean; panel: Panel | null; focus: Focus; route: Route | null;
  toasts: Toast[]; zone: number | null; trolley: boolean; locked: boolean;
  /** Открытая сессия кассы: её строки лежат на ленте в 3D. */
  session: Checkout | null;
  load(): Promise<void>; refreshProducts(): Promise<void>; refreshCart(): Promise<void>; refreshUser(): Promise<void>;
  open(p: Panel | null): void; setSettings(s: Partial<Settings>): void;
  auth(token: string): Promise<void>; logout(): void;
  add(id: number, quantity?: number): Promise<void>; putBack(id: number): Promise<void>;
  setQty(id: number, q: number): Promise<void>; clearCart(): Promise<void>; favorite(id: number): Promise<void>;
  toast(text: string, opt?: { bad?: boolean; delta?: string }): void; fail(e: unknown): void;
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
  const needUser = (then?: Panel) => {
    if (get().user) return false;
    get().open({ kind: 'auth', then });
    return true;
  };

  return {
    lang: localSettings().language, settings: localSettings(), user: null, status: 'loading', loadError: null,
    map: null, layout: null, products: new Map(), categories: [], banners: [], cart: null, busy: new Set(),
    entered: false, panel: null, focus: null, route: null, toasts: [], zone: null, trolley: true, locked: false, session: null,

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
    async refreshCart() { if (get().user) set({ cart: await inOrder(api.cart) }); },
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
      await get().refreshUser();
    },
    logout() {
      setToken(null);
      set({ user: null, cart: null, panel: null });
      void get().refreshProducts();
    },

    async add(id, quantity) {
      const p = get().products.get(id);
      if (!p || needUser(get().panel ?? undefined) || get().busy.has(id)) return;
      const q = quantity ?? p.weightStep;
      if (await cartCall(id, () => api.addToCart(id, q))) {
        const { lang, settings, toast } = get();
        beep('take', settings);
        toast(pick(lang, p.name), { delta: `+${qty(lang, q, p.unit)}` });
      }
    },
    async putBack(id) {
      const p = get().products.get(id);
      const line = get().cart?.items.find((l) => l.productId === id);
      if (!p || !line || get().busy.has(id)) return;
      const left = Math.round((line.quantity - p.weightStep) * 1000) / 1000;
      if (await cartCall(id, () => (left > 0 ? api.setQuantity(id, left) : api.removeFromCart(id)))) {
        const { lang, settings, toast } = get();
        beep('back', settings);
        toast(pick(lang, p.name), { delta: `−${qty(lang, p.weightStep, p.unit)}` });
      }
    },
    async setQty(id, q) { await cartCall(id, () => (q > 0 ? api.setQuantity(id, q) : api.removeFromCart(id))); },
    async clearCart() { try { set({ cart: await inOrder(api.clearCart) }); } catch (e) { get().fail(e); } },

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
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), opt.bad ? 5000 : 2400);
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
  useStore.setState({ user: null, cart: null });
  s.open({ kind: 'auth' });
  s.toast(translate(s.lang, 'e_session'), { bad: true });
});

export function useT() {
  const lang = useStore((s) => s.lang);
  return (k: Key, n?: string | number) => translate(lang, k, n);
}
export const nextLang = (l: Lang) => LANGS[(LANGS.indexOf(l) + 1) % LANGS.length];
