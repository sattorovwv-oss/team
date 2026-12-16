import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductUnit } from '../../common/enums';
import { linePrice } from '../../common/pricing';
import { Product } from '../products/product.entity';
import { CartItem } from './cart-item.entity';
import { AddToCartDto, UpdateCartItemDto } from './cart.dto';

export const DELIVERY_FEE = 15000;
export const FREE_DELIVERY_FROM = 200000;

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem) private readonly repo: Repository<CartItem>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  static checkQuantity(product: Product, quantity: number) {
    if (product.unit === ProductUnit.PIECE && !Number.isInteger(quantity)) {
      throw new BadRequestException(`"${product.name.uz}" is sold by piece — quantity must be a whole number`);
    }
    const step = product.weightStep || 1;
    const steps = quantity / step;
    if (Math.abs(steps - Math.round(steps)) > 1e-6) {
      throw new BadRequestException(`"${product.name.uz}": quantity must be a multiple of ${step} ${product.unit}`);
    }
  }

  async get(userId: number) {
    const rows = await this.repo.find({ where: { userId }, relations: { product: { brand: true } }, order: { id: 'ASC' } });
    const items = rows.map((r) => {
      const lp = linePrice(r.product, r.quantity);
      return { ...r, lineTotal: lp.total, savings: lp.savings, freeUnits: lp.freeUnits, available: r.product.isActive && r.product.stock >= r.quantity };
    });
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const savings = items.reduce((s, i) => s + i.savings, 0);
    const deliveryFee = subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
    return {
      items,
      summary: { positions: items.length, units: items.reduce((s, i) => s + (i.product.unit === ProductUnit.PIECE ? i.quantity : 1), 0), subtotal, savings, deliveryFee, freeDeliveryFrom: FREE_DELIVERY_FROM, total: subtotal + deliveryFee },
    };
  }

  private async product(id: number) {
    const p = await this.products.findOne({ where: { id, isActive: true } });
    if (!p) throw new NotFoundException(`Product #${id} not found`);
    return p;
  }

  async add(userId: number, dto: AddToCartDto) {
    const p = await this.product(dto.productId);
    CartService.checkQuantity(p, dto.quantity);
    const existing = await this.repo.findOne({ where: { userId, productId: p.id } });
    const quantity = (existing?.quantity ?? 0) + dto.quantity;
    if (quantity > p.stock) throw new BadRequestException(`Only ${p.stock} left in stock`);
    await this.repo.save(existing ? Object.assign(existing, { quantity }) : this.repo.create({ userId, productId: p.id, quantity }));
    return this.get(userId);
  }

  async update(userId: number, productId: number, dto: UpdateCartItemDto) {
    const item = await this.repo.findOne({ where: { userId, productId } });
    if (!item) throw new NotFoundException('This product is not in the cart');
    const p = await this.product(productId);
    CartService.checkQuantity(p, dto.quantity);
    if (dto.quantity > p.stock) throw new BadRequestException(`Only ${p.stock} left in stock`);
    item.quantity = dto.quantity;
    await this.repo.save(item);
    return this.get(userId);
  }

  /** "Tarozida tortish": price for a weighed amount; optionally puts it in the cart. */
  async weigh(userId: number, productId: number, weightKg: number, addToCart: boolean) {
    const p = await this.product(productId);
    if (p.unit !== ProductUnit.KG) throw new BadRequestException(`"${p.name.uz}" is not sold by weight`);
    const lp = linePrice(p, weightKg);
    const label = { productId: p.id, name: p.name, weightKg, pricePerKg: p.price, total: lp.total, savings: lp.savings, code: `21${String(p.id).padStart(5, '0')}${String(Math.round(weightKg * 1000)).padStart(5, '0')}` };
    if (!addToCart) return { label, cart: null };
    if (weightKg > p.stock) throw new BadRequestException(`Only ${p.stock} kg left`);
    const existing = await this.repo.findOne({ where: { userId, productId: p.id } });
    const quantity = Math.round(((existing?.quantity ?? 0) + weightKg) * 1000) / 1000;
    await this.repo.save(existing ? Object.assign(existing, { quantity }) : this.repo.create({ userId, productId: p.id, quantity }));
    return { label, cart: await this.get(userId) };
  }

  async remove(userId: number, productId: number) {
    await this.repo.delete({ userId, productId });
    return this.get(userId);
  }

  async clear(userId: number) {
    await this.repo.delete({ userId });
    return this.get(userId);
  }
}
