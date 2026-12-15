import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { paginate } from '../../common/dto/pagination.dto';
import { DeliveryType, OrderStatus, PaymentMethod, PaymentStatus, Role } from '../../common/enums';
import { Address } from '../addresses/address.entity';
import { CartItem } from '../cart/cart-item.entity';
import { CartService, DELIVERY_FEE, FREE_DELIVERY_FROM } from '../cart/cart.service';
import { Product } from '../products/product.entity';
import { Store } from '../stores/store.entity';
import { User } from '../users/user.entity';
import { Order, OrderItem } from './order.entity';
import { AdminOrdersQueryDto, CreateOrderDto, OrdersQueryDto, UpdateOrderStatusDto } from './orders.dto';

/** Which status may follow which. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.NEW]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.ASSEMBLING, OrderStatus.CANCELLED],
  [OrderStatus.ASSEMBLING]: [OrderStatus.DELIVERING, OrderStatus.READY_FOR_PICKUP, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERING]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.READY_FOR_PICKUP]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  /** Turns the cart into an order: checks stock, reserves it, empties the cart — all in one transaction. */
  create(userId: number, dto: CreateOrderDto) {
    return this.dataSource.transaction(async (em) => {
      const cart = await em.find(CartItem, { where: { userId }, order: { id: 'ASC' } });
      if (cart.length === 0) throw new BadRequestException('Cart is empty');

      const products = await em
        .createQueryBuilder(Product, 'p')
        .setLock('pessimistic_write')
        .whereInIds(cart.map((c) => c.productId))
        .getMany();
      const byId = new Map(products.map((p) => [p.id, p]));

      const items: Partial<OrderItem>[] = [];
      let subtotal = 0;
      let savings = 0;
      for (const c of cart) {
        const p = byId.get(c.productId);
        if (!p || !p.isActive) throw new BadRequestException(`Product #${c.productId} is no longer sold`);
        CartService.checkQuantity(p, c.quantity);
        if (p.stock < c.quantity) throw new BadRequestException(`"${p.name.uz}": only ${p.stock} left in stock`);
        const total = Math.round(p.price * c.quantity);
        subtotal += total;
        if (p.oldPrice && p.oldPrice > p.price) savings += Math.round((p.oldPrice - p.price) * c.quantity);
        items.push({ productId: p.id, name: p.name, image: p.images[0] ?? null, unit: p.unit, price: p.price, quantity: c.quantity, total });
        await em.update(Product, p.id, { stock: p.stock - c.quantity });
      }

      let address: Order['address'] = null;
      let storeId: number | null = null;
      let deliveryFee = 0;
      if (dto.deliveryType === DeliveryType.DELIVERY) {
        const a = await em.findOne(Address, { where: { id: dto.addressId, userId } });
        if (!a) throw new NotFoundException(`Address #${dto.addressId} not found`);
        const { city, street, apartment, entrance, floor, lat, lng } = a;
        address = { city, street, apartment, entrance, floor, lat, lng };
        deliveryFee = subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
      } else {
        const s = await em.findOne(Store, { where: { id: dto.storeId, isActive: true, hasPickup: true } });
        if (!s) throw new NotFoundException(`Pickup store #${dto.storeId} not found`);
        storeId = s.id;
      }

      const user = await em.findOneByOrFail(User, { id: userId });
      const order = em.create(Order, {
        number: `TMP-${Date.now()}-${userId}`,
        userId,
        deliveryType: dto.deliveryType,
        address,
        storeId,
        paymentMethod: dto.paymentMethod,
        contactPhone: dto.contactPhone ?? user.phone,
        comment: dto.comment ?? null,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        subtotal,
        savings,
        deliveryFee,
        total: subtotal + deliveryFee,
        items: items as OrderItem[],
      });
      const saved = await em.save(order);
      const d = new Date();
      saved.number = `K-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(saved.id).padStart(6, '0')}`;
      await em.update(Order, saved.id, { number: saved.number });
      await em.delete(CartItem, { userId });
      return this.load(em, saved.id);
    });
  }

  private async load(em: EntityManager, id: number) {
    const o = await em.findOne(Order, { where: { id }, relations: { items: true, store: true } });
    if (!o) throw new NotFoundException(`Order #${id} not found`);
    return o;
  }

  async findMine(userId: number, q: OrdersQueryDto) {
    const [items, total] = await this.repo.findAndCount({
      where: { userId, ...(q.status ? { status: q.status } : {}) },
      relations: { items: true, store: true },
      order: { id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginate(items, total, q);
  }

  async findAll(q: AdminOrdersQueryDto) {
    const qb = this.repo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.user', 'u')
      .leftJoinAndSelect('o.store', 's')
      .orderBy('o.id', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit);
    if (q.status) qb.andWhere('o.status = :status', { status: q.status });
    if (q.paymentStatus) qb.andWhere('o.paymentStatus = :ps', { ps: q.paymentStatus });
    if (q.deliveryType) qb.andWhere('o.deliveryType = :dt', { dt: q.deliveryType });
    if (q.userId) qb.andWhere('o.userId = :uid', { uid: q.userId });
    if (q.search) qb.andWhere('(o.number ILIKE :s OR o.contactPhone ILIKE :s)', { s: `%${q.search}%` });
    if (q.from) qb.andWhere('o.createdAt >= :from', { from: q.from });
    if (q.to) qb.andWhere(`o.createdAt < (:to::date + interval '1 day')`, { to: q.to });
    const [items, total] = await qb.getManyAndCount();
    return paginate(items, total, q);
  }

  async findOne(id: number, user: { id: number; role: Role }) {
    const o = await this.repo.findOne({ where: { id }, relations: { items: true, store: true, user: true } });
    if (!o) throw new NotFoundException(`Order #${id} not found`);
    if (user.role !== Role.ADMIN && o.userId !== user.id) throw new ForbiddenException('Not your order');
    return o;
  }

  /** Customer may cancel only before assembly starts. Stock is returned. */
  async cancelMine(userId: number, id: number, reason?: string) {
    const o = await this.findOne(id, { id: userId, role: Role.CUSTOMER });
    if (![OrderStatus.NEW, OrderStatus.CONFIRMED].includes(o.status)) {
      throw new BadRequestException(`Order in status "${o.status}" cannot be cancelled anymore`);
    }
    return this.setStatus(id, { status: OrderStatus.CANCELLED, reason });
  }

  setStatus(id: number, dto: UpdateOrderStatusDto) {
    return this.dataSource.transaction(async (em) => {
      const o = await this.load(em, id);
      if (!NEXT[o.status].includes(dto.status)) {
        throw new BadRequestException(
          `Cannot change status from "${o.status}" to "${dto.status}". Allowed: ${NEXT[o.status].join(', ') || 'none'}`,
        );
      }
      if (dto.status === OrderStatus.READY_FOR_PICKUP && o.deliveryType !== DeliveryType.PICKUP) {
        throw new BadRequestException('Only pickup orders can be ready_for_pickup');
      }
      if (dto.status === OrderStatus.DELIVERING && o.deliveryType !== DeliveryType.DELIVERY) {
        throw new BadRequestException('Only delivery orders can be delivering');
      }
      const patch: Partial<Order> = { status: dto.status };
      if (dto.status === OrderStatus.CANCELLED) {
        patch.cancelReason = dto.reason ?? null;
        for (const i of o.items) {
          if (i.productId) await em.increment(Product, { id: i.productId }, 'stock', i.quantity);
        }
        if (o.paymentStatus === PaymentStatus.PAID) patch.paymentStatus = PaymentStatus.REFUNDED;
      }
      if (dto.status === OrderStatus.COMPLETED && o.paymentMethod === PaymentMethod.CASH) {
        patch.paymentStatus = PaymentStatus.PAID;
      }
      await em.update(Order, id, patch);
      return this.load(em, id);
    });
  }

  async setPaymentStatus(id: number, paymentStatus: PaymentStatus) {
    const o = await this.repo.findOne({ where: { id } });
    if (!o) throw new NotFoundException(`Order #${id} not found`);
    await this.repo.update(id, { paymentStatus });
    return this.findOne(id, { id: 0, role: Role.ADMIN });
  }

  async stats() {
    const byStatusRows: { status: string; count: string }[] = await this.repo
      .createQueryBuilder('o').select('o.status', 'status').addSelect('COUNT(*)', 'count').groupBy('o.status').getRawMany();
    const byStatus = Object.fromEntries(byStatusRows.map((r) => [r.status, Number(r.count)]));
    const { revenue, avg } = await this.repo
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.total),0)', 'revenue')
      .addSelect('COALESCE(ROUND(AVG(o.total)),0)', 'avg')
      .where('o.status = :s', { s: OrderStatus.COMPLETED })
      .getRawOne();
    const top = await this.dataSource
      .createQueryBuilder(OrderItem, 'i')
      .innerJoin('i.order', 'o')
      .select('i.productId', 'productId')
      .addSelect(`(array_agg(i.name))[1]`, 'name')
      .addSelect('SUM(i.quantity)', 'quantity')
      .addSelect('SUM(i.total)', 'revenue')
      .where('o.status <> :c AND i.productId IS NOT NULL', { c: OrderStatus.CANCELLED })
      .groupBy('i.productId')
      .orderBy('SUM(i.quantity)', 'DESC')
      .limit(10)
      .getRawMany();
    const totalCustomers = await this.dataSource.getRepository(User).count({ where: { role: Role.CUSTOMER } });
    return {
      totalOrders: Object.values(byStatus).reduce((a, b) => a + b, 0),
      newOrders: byStatus[OrderStatus.NEW] ?? 0,
      revenue: Number(revenue),
      averageOrder: Number(avg),
      totalCustomers,
      byStatus,
      topProducts: top.map((t) => ({ productId: t.productId, name: t.name, quantity: Number(t.quantity), revenue: Number(t.revenue) })),
    };
  }
}
