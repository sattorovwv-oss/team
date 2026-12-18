import type * as T from './types';

export const API_URL: string = (import.meta.env.VITE_API_URL || 'https://api-production-2161462f.up.railway.app/api').replace(/\/+$/, '');
const ORIGIN = new URL(API_URL, location.href).origin;
const TOKEN_KEY = 'korzinka.token';

export class ApiError extends Error {
  status: number; // 0 — до сервера не достучались
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let token = localStorage.getItem(TOKEN_KEY);
let onUnauthorized = () => {};
export const hasToken = () => !!token;
export function setToken(value: string | null) {
  token = value;
  if (value) localStorage.setItem(TOKEN_KEY, value);
  else localStorage.removeItem(TOKEN_KEY);
}
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

async function request<R>(method: string, path: string, body?: unknown): Promise<R> {
  const sent = token;
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { ...(sent ? { Authorization: `Bearer ${sent}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const isLogin = path === '/auth/login';
    if (res.status === 401 && sent && sent === token && !isLogin) onUnauthorized();
    const m = data?.message;
    throw new ApiError(res.status, Array.isArray(m) ? m.join('; ') : m || res.statusText);
  }
  return data as R;
}
const get = <R>(p: string) => request<R>('GET', p);
const post = <R>(p: string, b: unknown = {}) => request<R>('POST', p, b);
const patch = <R>(p: string, b: unknown) => request<R>('PATCH', p, b);
const del = <R>(p: string) => request<R>('DELETE', p);

/** Обходит все страницы списка: limit в API не больше 100. */
async function all<R>(path: string): Promise<R[]> {
  const page = (n: number) => get<T.List<R>>(`${path}?limit=100&page=${n}`);
  const first = await page(1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => page(i + 2)));
  return [first, ...rest].flatMap((p) => p.items);
}

/** Картинки приходят относительным путём (/uploads/…) или полным адресом. */
export const fileUrl = (path: string) => (/^https?:/.test(path) ? path : ORIGIN + (path.startsWith('/') ? '' : '/') + path);

export const api = {
  login: (phone: string, password: string) => post<T.Auth>('/auth/login', { phone, password }),
  register: (b: { phone: string; fullName: string; password: string; email?: string; language: T.Lang }) => post<T.Auth>('/auth/register', b),
  me: () => get<T.User>('/users/me'),
  updateMe: (b: { fullName?: string; email?: string }) => patch<T.User>('/users/me', b),
  password: (currentPassword: string, newPassword: string) => patch('/users/me/password', { currentPassword, newPassword }),
  settings: () => get<T.Settings>('/users/me/settings'),
  updateSettings: (b: Partial<T.Settings>) => patch<T.Settings>('/users/me/settings', b),

  sections: () => get<T.StoreMap>('/sections'),
  categories: () => get<T.Category[]>('/categories?tree=true'),
  products: () => all<T.Product>('/products'),
  search: (q: string) => get<T.List<T.Product>>(`/products?limit=100&search=${encodeURIComponent(q)}`),
  product: (id: number) => get<T.Product>(`/products/${id}`),
  similar: (id: number) => get<T.Product[]>(`/products/${id}/similar?limit=4`),
  location: (id: number) => get<T.Location>(`/products/${id}/location`),
  banners: () => get<T.Banner[]>('/banners'),
  stores: () => get<T.Branch[]>('/stores'),

  reviews: (id: number) => get<T.List<T.Review>>(`/products/${id}/reviews?limit=50`),
  review: (id: number, rating: number, comment: string) => post<T.Review>(`/products/${id}/reviews`, { rating, ...(comment ? { comment } : {}) }),
  deleteReview: (id: number) => del(`/reviews/${id}`),
  favorites: () => get<{ productId: number; product: T.Product }[]>('/favorites'),
  setFavorite: (id: number, on: boolean) => (on ? post(`/favorites/${id}`) : del(`/favorites/${id}`)),

  cart: () => get<T.Cart>('/cart'),
  clearCart: () => del<T.Cart>('/cart'),
  addToCart: (productId: number, quantity: number) => post<T.Cart>('/cart/items', { productId, quantity }),
  setQuantity: (productId: number, quantity: number) => patch<T.Cart>(`/cart/items/${productId}`, { quantity }),
  removeFromCart: (productId: number) => del<T.Cart>(`/cart/items/${productId}`),
  weigh: (productId: number, weightKg: number, addToCart: boolean) =>
    post<{ label: T.ScaleLabel; cart: T.Cart | null }>('/cart/weigh', { productId, weightKg, addToCart }),

  checkout: () => post<T.Checkout>('/checkout'),
  checkoutState: (id: number) => get<T.Checkout>(`/checkout/${id}`),
  scan: (id: number) => post<{ scanned: T.CheckoutLine; session: T.Checkout; readyToPay: boolean }>(`/checkout/${id}/scan`),
  scanAll: (id: number) => post<T.Checkout>(`/checkout/${id}/scan-all`),
  pay: (id: number, paymentMethod: T.PayMethod, useBonus: number) =>
    post<T.Receipt>(`/checkout/${id}/pay`, { paymentMethod, ...(useBonus > 0 ? { useBonus } : {}) }),
  cancelCheckout: (id: number) => post(`/checkout/${id}/cancel`),

  addresses: () => get<T.Address[]>('/addresses'),
  addAddress: (b: Record<string, unknown>) => post<T.Address>('/addresses', b),
  deleteAddress: (id: number) => del(`/addresses/${id}`),
  defaultAddress: (id: number) => patch<T.Address>(`/addresses/${id}`, { isDefault: true }),
  createOrder: (b: Record<string, unknown>) => post<T.Order>('/orders', b),
  orders: (page: number) => get<T.List<T.Order>>(`/orders/my?limit=20&page=${page}`),
  cancelOrder: (id: number) => post<T.Order>(`/orders/${id}/cancel`),
  bonus: () => get<T.Bonus>('/bonus/me?limit=50'),
  /** Сообщает, где стоит покупатель, и возвращает остальных, кто сейчас в зале. */
  presence: (me: T.Spot) => post<T.Spot[]>('/presence', me),
  /** Передаёт сообщения людям в зале и забирает свои. missed — до кого не дошло. */
  talk: (b: { id: string; key: string; messages: T.TalkOut[] }) => post<{ messages: T.TalkIn[]; missed: string[] }>('/talk', b),
};
