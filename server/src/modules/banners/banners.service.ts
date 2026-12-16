import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Banner } from './banner.entity';
import { BannersQueryDto, CreateBannerDto, UpdateBannerDto } from './banners.dto';

@Injectable()
export class BannersService {
  constructor(@InjectRepository(Banner) private readonly repo: Repository<Banner>) {}

  /** Active banners whose date window includes now. */
  active(q: BannersQueryDto) {
    const qb = this.repo
      .createQueryBuilder('b')
      .where('b.isActive = true')
      .andWhere('(b.startsAt IS NULL OR b.startsAt <= now())')
      .andWhere('(b.endsAt IS NULL OR b.endsAt >= now())')
      .orderBy('b.sortOrder', 'ASC')
      .addOrderBy('b.id', 'DESC');
    if (q.placement) qb.andWhere('b.placement = :p', { p: q.placement });
    return qb.getMany();
  }

  all() {
    return this.repo.find({ order: { sortOrder: 'ASC', id: 'DESC' } });
  }

  async findOne(id: number) {
    const b = await this.repo.findOne({ where: { id } });
    if (!b) throw new NotFoundException(`Banner #${id} not found`);
    return b;
  }

  create(dto: CreateBannerDto) {
    return this.repo.save(this.repo.create(dto as Partial<Banner>));
  }

  async update(id: number, dto: UpdateBannerDto) {
    return this.repo.save(Object.assign(await this.findOne(id), dto));
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.repo.delete(id);
    return { message: `Banner #${id} deleted` };
  }
}
