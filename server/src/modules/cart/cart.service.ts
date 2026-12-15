import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductUnit } from '../../common/enums';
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
  }

  async get(userId: number) {
    const rows = await this.repo.find({ where: { userId }, relations: { product: { brand: true } }, order: { id: 'ASC' } });
    const items = rows.map((r) => ({
      ...r,
      lineTotal: Math.round(r.product.price * r.quantity),
      available: r.product.isActive && r.product.stock >= r.quantity,
    }));
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
    const savings = items.reduce(
      (s, i) => s + (i.product.oldPrice && i.product.oldPrice > i.product.price ? Math.round((i.product.oldPrice - i.product.price) * i.quantity) : 0),
      0,
    );
    const deliveryFee = subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
    return {
      items,
      summary: { positions: items.length, subtotal, savings, deliveryFee, freeDeliveryFrom: FREE_DELIVERY_FROM, total: subtotal + deliveryFee },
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

  async remove(userId: number, productId: number) {
    await this.repo.delete({ userId, productId });
    return this.get(userId);
  }

  async clear(userId: number) {
    await this.repo.delete({ userId });
    return this.get(userId);
  }
}
