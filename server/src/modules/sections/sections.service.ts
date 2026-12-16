import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SectionType } from '../../common/enums';
import { Product } from '../products/product.entity';
import { Section } from './section.entity';
import { CreateSectionDto, UpdateSectionDto } from './sections.dto';

export const STORE_PLAN = { width: 40, height: 28 };
const centre = (s: Section) => ({ x: Math.round((s.x + s.width / 2) * 10) / 10, y: Math.round((s.y + s.height / 2) * 10) / 10 });

@Injectable()
export class SectionsService {
  constructor(
    @InjectRepository(Section) private readonly repo: Repository<Section>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  async map() {
    const sections = await this.repo.find({ order: { sortOrder: 'ASC', id: 'ASC' } });
    const counts: { sid: number; c: string }[] = await this.products
      .createQueryBuilder('p').select('p.sectionId', 'sid').addSelect('COUNT(*)', 'c')
      .where('p.isActive = true AND p.sectionId IS NOT NULL').groupBy('p.sectionId').getRawMany();
    const byId = new Map(counts.map((r) => [r.sid, Number(r.c)]));
    sections.forEach((s) => (s.productCount = byId.get(s.id) ?? 0));
    return { ...STORE_PLAN, sections };
  }

  async findOne(idOrSlug: string) {
    const where = /^\d+$/.test(idOrSlug) ? { id: +idOrSlug } : { slug: idOrSlug };
    const s = await this.repo.findOne({ where });
    if (!s) throw new NotFoundException(`Section "${idOrSlug}" not found`);
    return s;
  }

  /** "Qayerda?" / "Yoʻlni koʻrsatish": where the product is and where the checkout is. */
  async locate(productId: number) {
    const p = await this.products.findOne({ where: { id: productId }, relations: { section: true } });
    if (!p) throw new NotFoundException(`Product #${productId} not found`);
    const checkout = await this.repo.findOne({ where: { type: SectionType.CHECKOUT }, order: { sortOrder: 'ASC' } });
    return {
      productId: p.id,
      section: p.section,
      shelf: p.shelf,
      target: p.section ? centre(p.section) : null,
      checkout: checkout ? centre(checkout) : null,
    };
  }

  create(dto: CreateSectionDto) {
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: number, dto: UpdateSectionDto) {
    return this.repo.save(Object.assign(await this.findOne(String(id)), dto));
  }

  async remove(id: number) {
    await this.findOne(String(id));
    await this.repo.delete(id);
    return { message: `Section #${id} deleted` };
  }
}
