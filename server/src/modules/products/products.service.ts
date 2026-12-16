import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate } from '../../common/dto/pagination.dto';
import { Category } from '../categories/category.entity';
import { Favorite } from '../favorites/favorite.entity';
import { Product } from './product.entity';
import { CreateProductDto, ProductsQueryDto, UpdateProductDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly repo: Repository<Product>,
    @InjectRepository(Category) private readonly categories: Repository<Category>,
    @InjectRepository(Favorite) private readonly favorites: Repository<Favorite>,
  ) {}

  /** A category id plus all its descendants. */
  private async categoryWithChildren(rootId: number): Promise<number[]> {
    const rows: { id: number }[] = await this.categories.query(
      `WITH RECURSIVE t AS (SELECT id FROM categories WHERE id = $1
         UNION ALL SELECT c.id FROM categories c JOIN t ON c."parentId" = t.id)
       SELECT id FROM t`,
      [rootId],
    );
    return rows.map((r) => r.id);
  }

  async findAll(q: ProductsQueryDto, userId?: number, isAdmin = false) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.brand', 'brand')
      .leftJoinAndSelect('p.category', 'category')
      .leftJoinAndSelect('p.section', 'section');

    if (!(isAdmin && q.includeInactive)) qb.andWhere('p.isActive = true');

    if (q.search) {
      qb.andWhere(
        `(p.name->>'uz' ILIKE :s OR p.name->>'ru' ILIKE :s OR p.name->>'en' ILIKE :s OR p.slug ILIKE :s OR p.barcode = :raw)`,
        { s: `%${q.search}%`, raw: q.search },
      );
    }

    let categoryId = q.categoryId;
    if (q.categorySlug) {
      const c = await this.categories.findOne({ where: { slug: q.categorySlug } });
      if (!c) throw new NotFoundException(`Category "${q.categorySlug}" not found`);
      categoryId = c.id;
    }
    if (categoryId) qb.andWhere('p.categoryId IN (:...cids)', { cids: await this.categoryWithChildren(categoryId) });

    if (q.brandIds?.length) qb.andWhere('p.brandId IN (:...bids)', { bids: q.brandIds });
    if (q.minPrice !== undefined) qb.andWhere('p.price >= :min', { min: q.minPrice });
    if (q.maxPrice !== undefined) qb.andWhere('p.price <= :max', { max: q.maxPrice });
    if (q.minPrice !== undefined && q.maxPrice !== undefined && q.minPrice > q.maxPrice) {
      throw new BadRequestException('minPrice cannot be greater than maxPrice');
    }
    if (q.onSale) qb.andWhere(`((p.oldPrice IS NOT NULL AND p.oldPrice > p.price) OR p.promoType <> 'none')`);
    if (q.promoType) qb.andWhere('p.promoType = :pt', { pt: q.promoType });
    if (q.sectionId) qb.andWhere('p.sectionId = :sid', { sid: q.sectionId });
    if (q.isNew) qb.andWhere('p.isNew = true');
    if (q.inStock) qb.andWhere('p.stock > 0');
    if (q.unit) qb.andWhere('p.unit = :unit', { unit: q.unit });

    const sortMap: Record<string, string> = {
      createdAt: 'p.createdAt',
      price: 'p.price',
      rating: 'p.rating',
      name: `p.name->>'uz'`,
    };
    if (q.sortBy === 'discount') {
      qb.addSelect('COALESCE(1 - p.price::float / NULLIF(p.oldPrice, 0), 0)', 'disc').orderBy('disc', q.order);
    } else {
      qb.orderBy(sortMap[q.sortBy], q.order);
    }
    qb.addOrderBy('p.id', 'DESC').offset((q.page - 1) * q.limit).limit(q.limit);

    const [items, total] = await qb.getManyAndCount();
    await this.markFavorites(items, userId);
    return paginate(items, total, q);
  }

  private async markFavorites(items: Product[], userId?: number) {
    if (!userId || items.length === 0) return;
    const favs = await this.favorites
      .createQueryBuilder('f')
      .where('f.userId = :userId AND f.productId IN (:...ids)', { userId, ids: items.map((i) => i.id) })
      .getMany();
    const set = new Set(favs.map((f) => f.productId));
    items.forEach((i) => (i.isFavorite = set.has(i.id)));
  }

  async findOne(idOrSlug: string, userId?: number) {
    const where = /^\d+$/.test(idOrSlug) ? { id: +idOrSlug } : { slug: idOrSlug };
    const p = await this.repo.findOne({ where, relations: { brand: true, category: true, section: true } });
    if (!p) throw new NotFoundException(`Product "${idOrSlug}" not found`);
    await this.markFavorites([p], userId);
    return p;
  }

  async similar(id: number, limit = 8) {
    const p = await this.findOne(String(id));
    return this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.brand', 'brand')
      .where('p.isActive = true AND p.id <> :id', { id })
      .andWhere(p.categoryId ? 'p.categoryId = :cid' : '1=1', { cid: p.categoryId })
      .orderBy('p.rating', 'DESC')
      .take(limit)
      .getMany();
  }

  async create(dto: CreateProductDto) {
    const saved = await this.repo.save(this.repo.create(dto));
    return this.findOne(String(saved.id));
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.findOne(String(id));
    await this.repo.update(id, dto);
    return this.findOne(String(id));
  }

  async remove(id: number) {
    await this.findOne(String(id));
    await this.repo.delete(id);
    return { message: `Product #${id} deleted` };
  }
}
