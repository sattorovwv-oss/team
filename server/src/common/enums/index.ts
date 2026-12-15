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
}

export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  CLICK = 'click',
  PAYME = 'payme',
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
