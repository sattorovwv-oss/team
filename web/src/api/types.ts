// Типы повторяют схему /docs-json. Только поля, которые сайт использует.
export type Lang = 'uz' | 'ru' | 'en';
export interface L10n { uz: string; ru?: string; en?: string }
export interface Meta { page: number; limit: number; total: number; totalPages: number }
export interface List<T> { items: T[]; meta: Meta }

export interface Settings {
  language: Lang; volume: number; music: boolean; mouseSensitivity: number;
  invertY: boolean; cameraShake: boolean; graphicsQuality: 'low' | 'medium' | 'high';
}
export interface User { id: number; phone: string; fullName: string; email?: string | null; language: Lang; bonusBalance: number }
/** Место человека в зале: x, y в метрах на плане, как в /sections, angle — куда смотрит, в радианах. */
export interface Spot { id: string; x: number; y: number; angle: number }
type TalkKind = 'text' | 'call' | 'answer' | 'bye';
export interface TalkOut { to: string; kind: TalkKind; data: string }
export interface TalkIn { from: string; kind: TalkKind; data: string }
export interface Auth { accessToken: string; expiresIn: string; user: User }

export interface Category {
  id: number; slug: string; name: L10n; color?: string | null; icon?: string | null;
  parentId?: number | null; children?: Category[]; productCount?: number;
}
export interface Section {
  id: number; slug: string; name: L10n; type: 'zone' | 'checkout' | 'scale' | 'entrance';
  color?: string | null; x: number; y: number; width: number; height: number; productCount?: number;
}
export interface StoreMap { width: number; height: number; sections: Section[] }
export type Unit = 'piece' | 'kg' | 'l';
export interface Product {
  id: number; slug: string; name: L10n; description?: L10n | null; price: number; oldPrice?: number | null;
  discountPercent: number; unit: Unit; promoType: string; promoLabel?: L10n | null; weightStep: number;
  sectionId?: number | null; section?: Section | null; shelf?: string | null; size?: string | null;
  images: string[]; stock: number; minStock: number; categoryId?: number | null; category?: Category | null;
  brand?: { id: number; name: string; country?: string | null } | null;
  rating: number; reviewCount: number; isNew: boolean; isActive: boolean; isFavorite?: boolean;
}
export interface Location { productId: number; section: Section | null; shelf?: string | null; target: { x: number; y: number } | null }
export interface Review { id: number; userId: number; user?: { id: number; fullName: string }; rating: number; comment?: string | null; createdAt: string }

export interface CartLine {
  id: number; productId: number; product: Product; quantity: number; lineTotal: number;
  savings: number; freeUnits: number; available: boolean;
}
export interface CartSummary {
  positions: number; units: number; subtotal: number; savings: number; deliveryFee: number; freeDeliveryFrom: number; total: number;
}
export interface Cart { items: CartLine[]; summary: CartSummary }
export interface ScaleLabel { productId: number; name: L10n; weightKg: number; pricePerKg: number; total: number; savings: number; code: string }

export interface CheckoutLine {
  productId: number; name: L10n; image?: string | null; unit: Unit; price: number; quantity: number;
  freeUnits: number; total: number; savings: number; scanned: boolean;
}
export interface Checkout {
  id: number; status: 'scanning' | 'paid' | 'cancelled'; items: CheckoutLine[]; scannedCount: number;
  positions: number; runningTotal: number; subtotal: number; savings: number;
}
export type PayMethod = 'card' | 'cash' | 'app';
export interface Receipt {
  number: string; orderId: number; items: { name: L10n; quantity: number; unit: Unit; price: number; total: number }[];
  subtotal: number; savings: number; bonusUsed: number; total: number; paymentMethod: PayMethod;
  bonusEarned: number; bonusBalance: number; paidAt: string; demo: boolean; note: string;
}

export interface Address {
  id: number; title: string; city: string; street: string; apartment?: string | null; entrance?: string | null;
  floor?: string | null; isDefault: boolean;
}
export interface Branch {
  id: number; name: string; city: string; address: string; openTime: string; closeTime: string; isOpen24h: boolean; hasPickup: boolean;
}
export type OrderStatus = 'new' | 'confirmed' | 'assembling' | 'delivering' | 'ready_for_pickup' | 'completed' | 'cancelled';
export type OrderPay = 'cash' | 'card' | 'click' | 'payme' | 'app';
export interface Order {
  id: number; createdAt: string; number: string; status: OrderStatus; deliveryType: 'delivery' | 'pickup' | 'in_store';
  address?: { city: string; street: string; apartment?: string | null } | null; store?: Branch | null;
  paymentMethod: OrderPay; paymentStatus: 'pending' | 'paid' | 'refunded';
  contactPhone: string; comment?: string | null; scheduledAt?: string | null; subtotal: number; savings: number;
  deliveryFee: number; bonusUsed: number; total: number; bonusEarned: number; cancelReason?: string | null;
  items: { id: number; productId?: number | null; name: L10n; unit: Unit; price: number; quantity: number; freeUnits: number; total: number }[];
}
export interface Bonus {
  balance: number; rate: number; meta: Meta;
  items: { id: number; amount: number; balanceAfter: number; type: 'gift' | 'earn' | 'spend' | 'refund' | 'adjust'; createdAt: string }[];
}
export interface Banner { id: number; title: L10n; subtitle?: L10n | null; image: string; link?: string | null; placement: string }
