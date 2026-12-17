import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { paginate } from '../../common/dto/pagination.dto';
import { CartService } from '../cart/cart.service';
import { Product } from '../products/product.entity';
import { Section } from '../sections/section.entity';
import { AdjustStockDto, LowStockQueryDto, MovementsQueryDto, RestockDto } from './inventory.dto';
import { StockMovement, StockReason } from './stock-movement.entity';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(StockMovement) private readonly movements: Repository<StockMovement>,
    private readonly dataSource: DataSource,
  ) {}

  /** Shelves at or below their alert level, emptiest first. */
  async lowStock(q: LowStockQueryDto) {
    const qb = this.products
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.section', 'section')
      .where('p.isActive = true AND p.stock <= p.minStock');
    if (q.sectionId) qb.andWhere('p.sectionId = :s', { s: q.sectionId });
    qb.orderBy('p.stock / NULLIF(p.minStock, 0)', 'ASC', 'NULLS FIRST').addOrderBy('p.id', 'ASC').offset((q.page - 1) * q.limit).limit(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return paginate(
      items.map((p) => {
        const fill = p.minStock > 0 ? round3(p.stock / p.minStock) : 0;
        return Object.assign(p, { fill, level: p.stock <= 0 ? 'empty' : 'low' });
      }),
      total,
      q,
    );
  }

  /** Numbers for the admin map: per section how many shelves are low or empty. */
  async summary() {
    const rows: { sectionId: number | null; products: string; low: string; empty: string; value: string }[] = await this.products
      .createQueryBuilder('p')
      .select('p.sectionId', 'sectionId')
      .addSelect('COUNT(*)', 'products')
      .addSelect('COUNT(*) FILTER (WHERE p.stock <= p.minStock)', 'low')
      .addSelect('COUNT(*) FILTER (WHERE p.stock <= 0)', 'empty')
      .addSelect('COALESCE(SUM(p.stock * p.price), 0)', 'value')
      .where('p.isActive = true')
      .groupBy('p.sectionId')
      .getRawMany();
    const sections = await this.dataSource.getRepository(Section).find({ order: { sortOrder: 'ASC' } });
    const byId = new Map(rows.map((r) => [r.sectionId, r]));
    const sum = (k: 'products' | 'low' | 'empty' | 'value') => rows.reduce((s, r) => s + Number(r[k]), 0);
    return {
      products: sum('products'),
      low: sum('low'),
      empty: sum('empty'),
      stockValue: Math.round(sum('value')),
      sections: sections
        .filter((s) => byId.has(s.id))
        .map((s) => {
          const r = byId.get(s.id)!;
          return { sectionId: s.id, slug: s.slug, name: s.name, products: Number(r.products), low: Number(r.low), empty: Number(r.empty) };
        }),
    };
  }

  /** Unpack the box onto the shelves: adds stock and writes one history line per product, all or nothing. */
  restock(userId: number, dto: RestockDto) {
    const ids = dto.items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each product only once per restock');
    return this.dataSource.transaction(async (em) => {
      const found = await em.createQueryBuilder(Product, 'p').setLock('pessimistic_write').whereInIds(ids).getMany();
      const byId = new Map(found.map((p) => [p.id, p]));
      const updated: Product[] = [];
      for (const line of dto.items) {
        const p = byId.get(line.productId);
        if (!p) throw new NotFoundException(`Product #${line.productId} not found`);
        CartService.checkQuantity(p, line.quantity);
        const stockAfter = round3(p.stock + line.quantity);
        await em.update(Product, p.id, { stock: stockAfter });
        await em.save(em.create(StockMovement, { productId: p.id, userId, delta: line.quantity, stockAfter, reason: StockReason.RESTOCK, note: dto.note ?? null }));
        updated.push(Object.assign(p, { stock: stockAfter }));
      }
      return { restocked: updated.length, products: updated };
    });
  }

  /** Correct a count or write off damaged goods. */
  adjust(userId: number, dto: AdjustStockDto) {
    if (dto.reason === StockReason.RESTOCK) throw new BadRequestException('Use POST /inventory/restock to add goods');
    return this.dataSource.transaction(async (em) => {
      const p = await em.findOne(Product, { where: { id: dto.productId }, lock: { mode: 'pessimistic_write' } });
      if (!p) throw new NotFoundException(`Product #${dto.productId} not found`);
      const stockAfter = round3(p.stock + dto.delta);
      if (stockAfter < 0) throw new BadRequestException(`Only ${p.stock} in stock`);
      await em.update(Product, p.id, { stock: stockAfter });
      return em.save(em.create(StockMovement, { productId: p.id, userId, delta: dto.delta, stockAfter, reason: dto.reason, note: dto.note }));
    });
  }

  async history(q: MovementsQueryDto) {
    const qb = this.movements
      .createQueryBuilder('m')
      .leftJoin('m.product', 'p')
      .leftJoin('m.user', 'u')
      .addSelect(['p.id', 'p.name', 'u.id', 'u.fullName'])
      .orderBy('m.createdAt', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit);
    if (q.productId) qb.andWhere('m.productId = :pid', { pid: q.productId });
    if (q.reason) qb.andWhere('m.reason = :r', { r: q.reason });
    const [rows, total] = await qb.getManyAndCount();
    return paginate(
      rows.map(({ product, user, ...m }) => ({ ...m, productName: product?.name, userName: user?.fullName ?? null })),
      total,
      q,
    );
  }
}
