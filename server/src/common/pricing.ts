import { ProductUnit, PromoType } from './enums';

interface Priced {
  price: number;
  oldPrice: number | null;
  unit: ProductUnit;
  promoType: PromoType;
}

export interface LinePrice {
  /** What the customer pays for this line, soʻm */
  total: number;
  /** Saved vs. the old price and free units, soʻm */
  savings: number;
  /** Pieces given for free by a 1+1 promo */
  freeUnits: number;
}

/** One place for line pricing: used by the cart, the checkout counter and orders. */
export function linePrice(p: Priced, quantity: number): LinePrice {
  const freeUnits = p.promoType === PromoType.ONE_PLUS_ONE && p.unit === ProductUnit.PIECE ? Math.floor(quantity / 2) : 0;
  const total = Math.round(p.price * (quantity - freeUnits));
  const regular = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : p.price;
  return { total, savings: Math.round(regular * quantity) - total, freeUnits };
}

/** Labels the frontend shows on the price tag. */
export const PROMO_LABELS: Record<PromoType, { uz: string; ru: string; en: string } | null> = {
  [PromoType.NONE]: null,
  [PromoType.BETTER_PRICE]: { uz: 'Yanada arzon narx!', ru: 'Ещё дешевле!', en: 'Even lower price!' },
  [PromoType.PRICE_ANSWER]: { uz: 'Narxiga javob!', ru: 'Ответ на цену!', en: 'Price match!' },
  [PromoType.SUPER_PRICE]: { uz: 'Super narx', ru: 'Супер цена', en: 'Super price' },
  [PromoType.CHEAPER_AT_CHECKOUT]: { uz: 'Kassada arzon!', ru: 'Дешевле на кассе!', en: 'Cheaper at checkout!' },
  [PromoType.ONE_PLUS_ONE]: { uz: 'Aksiya 1+1', ru: 'Акция 1+1', en: '1+1 deal' },
};
