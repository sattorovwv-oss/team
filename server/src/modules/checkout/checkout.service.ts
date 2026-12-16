import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CheckoutStatus, DeliveryType, OrderStatus, PaymentStatus } from '../../common/enums';
import { linePrice } from '../../common/pricing';
import { CartItem } from '../cart/cart-item.entity';
import { Order, OrderItem } from '../orders/order.entity';
import { OrdersService } from '../orders/orders.service';
import { User } from '../users/user.entity';
import { CheckoutSession } from './checkout-session.entity';
import { PayDto } from './checkout.dto';

@Injectable()
export class CheckoutService {
  constructor(
    @InjectRepository(CheckoutSession) private readonly repo: Repository<CheckoutSession>,
    @InjectRepository(CartItem) private readonly cart: Repository<CartItem>,
    private readonly orders: OrdersService,
    private readonly dataSource: DataSource,
  ) {}

  /** "Kassada toʻlash": freezes the cart into a session. An open session is replaced. */
  async start(userId: number, storeId?: number) {
    const rows = await this.cart.find({ where: { userId }, relations: { product: true }, order: { id: 'ASC' } });
    if (rows.length === 0) throw new BadRequestException('Cart is empty');
    const items = rows.map((r) => {
      const lp = linePrice(r.product, r.quantity);
      return {
        productId: r.productId, name: r.product.name, image: r.product.images[0] ?? null, unit: r.product.unit,
        price: r.product.price, quantity: r.quantity, freeUnits: lp.freeUnits, total: lp.total, savings: lp.savings, scanned: false,
      };
    });
    await this.repo.update({ userId, status: CheckoutStatus.SCANNING }, { status: CheckoutStatus.CANCELLED });
    return this.repo.save(
      this.repo.create({
        userId, storeId: storeId ?? null, items, positions: items.length, scannedCount: 0, runningTotal: 0,
        subtotal: items.reduce((s, i) => s + i.total, 0), savings: items.reduce((s, i) => s + i.savings, 0),
      }),
    );
  }

  async get(userId: number, id: number) {
    const s = await this.repo.findOne({ where: { id } });
    if (!s) throw new NotFoundException(`Checkout #${id} not found`);
    if (s.userId !== userId) throw new ForbiddenException('Not your checkout');
    return s;
  }

  private async open(userId: number, id: number) {
    const s = await this.get(userId, id);
    if (s.status !== CheckoutStatus.SCANNING) throw new BadRequestException(`Checkout is already ${s.status}`);
    return s;
  }

  /** One item passes the scanner. */
  async scan(userId: number, id: number, productId?: number) {
    const s = await this.open(userId, id);
    const line = productId ? s.items.find((i) => i.productId === productId) : s.items.find((i) => !i.scanned);
    if (!line) throw new BadRequestException(productId ? `Product #${productId} is not in this checkout` : 'Everything is scanned');
    if (line.scanned) throw new BadRequestException(`"${line.name.uz}" is already scanned`);
    line.scanned = true;
    s.scannedCount += 1;
    s.runningTotal += line.total;
    await this.repo.save(s);
    return { scanned: line, session: s, readyToPay: s.scannedCount === s.positions };
  }

  async scanAll(userId: number, id: number) {
    const s = await this.open(userId, id);
    s.items.forEach((i) => (i.scanned = true));
    s.scannedCount = s.positions;
    s.runningTotal = s.subtotal;
    return this.repo.save(s);
  }

  /** "Qanday toʻlaysiz?" → order + receipt. Demo: no money moves. */
  pay(userId: number, id: number, dto: PayDto) {
    return this.dataSource.transaction(async (em) => {
      const s = await em.findOne(CheckoutSession, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!s || s.userId !== userId) throw new NotFoundException(`Checkout #${id} not found`);
      if (s.status !== CheckoutStatus.SCANNING) throw new BadRequestException(`Checkout is already ${s.status}`);
      if (s.scannedCount < s.positions) throw new BadRequestException(`Scan everything first: ${s.scannedCount}/${s.positions}`);

      const { items, subtotal, savings } = await this.orders.reserve(em, s.items);
      const user = await em.findOneByOrFail(User, { id: userId });
      if ((dto.useBonus ?? 0) > user.bonusBalance) throw new BadRequestException(`Not enough bonus: balance ${user.bonusBalance}`);
      const saved = await this.orders.saveOrder(
        em,
        {
          userId, deliveryType: DeliveryType.IN_STORE, storeId: s.storeId, paymentMethod: dto.paymentMethod,
          paymentStatus: PaymentStatus.PAID, status: OrderStatus.COMPLETED, contactPhone: user.phone,
          subtotal, savings, deliveryFee: 0, items: items as OrderItem[],
        },
        dto.useBonus ?? 0,
      );
      const order = await em.findOneOrFail(Order, { where: { id: saved.id }, relations: { items: true } });
      const bonusEarned = await this.orders.creditBonus(em, order);

      const paidAt = new Date();
      await em.update(CheckoutSession, id, { status: CheckoutStatus.PAID, paymentMethod: dto.paymentMethod, orderId: order.id, paidAt });
      await em.delete(CartItem, { userId });
      const after = await em.findOneByOrFail(User, { id: userId });
      return {
        number: order.number,
        orderId: order.id,
        items: order.items.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit, price: i.price, total: i.total })),
        subtotal: order.subtotal,
        savings: order.savings,
        bonusUsed: order.bonusUsed,
        total: order.total,
        paymentMethod: dto.paymentMethod,
        bonusEarned,
        bonusBalance: after.bonusBalance,
        paidAt,
        demo: true,
        note: 'Demo: pul yechilmaydi',
      };
    });
  }

  async cancel(userId: number, id: number) {
    const s = await this.open(userId, id);
    s.status = CheckoutStatus.CANCELLED;
    return this.repo.save(s);
  }
}
