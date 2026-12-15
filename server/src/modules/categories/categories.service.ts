import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './category.entity';
import { CategoriesQueryDto, CreateCategoryDto, UpdateCategoryDto } from './categories.dto';

@Injectable()
export class CategoriesService {
  constructor(@InjectRepository(Category) private readonly repo: Repository<Category>) {}

  async findAll(q: CategoriesQueryDto) {
    const qb = this.repo
      .createQueryBuilder('c')
      .loadRelationCountAndMap('c.productCount', 'c.products', 'p', (sq) => sq.where('p.isActive = true'))
      .orderBy('c.sortOrder', 'ASC')
      .addOrderBy('c.id', 'ASC');
    if (!q.includeInactive) qb.andWhere('c.isActive = true');
    if (q.parentId !== undefined && !q.tree) qb.andWhere('c.parentId = :pid', { pid: q.parentId });
    const list = await qb.getMany();
    if (!q.tree) return list;

    const byId = new Map(list.map((c) => [c.id, { ...c, children: [] as Category[] }]));
    const roots: Category[] = [];
    for (const c of byId.values()) {
      const parent = c.parentId ? byId.get(c.parentId) : undefined;
      (parent ? parent.children : roots).push(c);
    }
    return roots;
  }

  async findOne(idOrSlug: string) {
    const where = /^\d+$/.test(idOrSlug) ? { id: +idOrSlug } : { slug: idOrSlug };
    const c = await this.repo.findOne({ where, relations: { children: true, parent: true } });
    if (!c) throw new NotFoundException(`Category "${idOrSlug}" not found`);
    return c;
  }

  async create(dto: CreateCategoryDto) {
    if (dto.parentId) await this.findOne(String(dto.parentId));
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const c = await this.findOne(String(id));
    if (dto.parentId === id) throw new BadRequestException('A category cannot be its own parent');
    if (dto.parentId) await this.findOne(String(dto.parentId));
    const { children, parent, ...plain } = c;
    return this.repo.save({ ...plain, ...dto });
  }

  async remove(id: number) {
    await this.findOne(String(id));
    await this.repo.delete(id);
    return { message: `Category #${id} deleted` };
  }
}
