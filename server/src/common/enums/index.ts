export enum Role {
  CUSTOMER = 'customer',
  ADMIN = 'admin',
}

export enum Lang {
  UZ = 'uz',
  RU = 'ru',
  EN = 'en',
}

/** How a product is sold: per piece, per kilogram (weighed) or per litre. */
export enum ProductUnit {
  PIECE = 'piece',
  KG = 'kg',
  LITRE = 'l',
}

export enum OrderStatus {
  NEW = 'new',
  CONFIRMED = 'confirmed',
  ASSEMBLING = 'assembling',
  DELIVERING = 'delivering',
  READY_FOR_PICKUP = 'ready_for_pickup',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum DeliveryType {
  DELIVERY = 'delivery',
  PICKUP = 'pickup',
  /** Bought in the store at the checkout counter (kassa) */
  IN_STORE = 'in_store',
}

export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  CLICK = 'click',
  PAYME = 'payme',
  /** Paid with the Korzinka mobile app (QR) */
  APP = 'app',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  REFUNDED = 'refunded',
}

export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

/** Promo badge shown on the price tag. `one_plus_one` also changes the price: every 2nd piece is free. */
export enum PromoType {
  NONE = 'none',
  BETTER_PRICE = 'yanada_arzon',
  PRICE_ANSWER = 'narxiga_javob',
  SUPER_PRICE = 'super_narx',
  CHEAPER_AT_CHECKOUT = 'kassada_arzon',
  ONE_PLUS_ONE = 'one_plus_one',
}

export enum SectionType {
  ZONE = 'zone',
  CHECKOUT = 'checkout',
  SCALE = 'scale',
  ENTRANCE = 'entrance',
}

export enum CheckoutStatus {
  SCANNING = 'scanning',
  PAID = 'paid',
  CANCELLED = 'cancelled',
}

export enum BonusType {
  GIFT = 'gift',
  EARN = 'earn',
  SPEND = 'spend',
  REFUND = 'refund',
  ADJUST = 'adjust',
}

export enum GraphicsQuality {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}
