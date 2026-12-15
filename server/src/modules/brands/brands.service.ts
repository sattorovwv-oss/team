import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { paginate } from '../../common/dto/pagination.dto';
import { Brand } from './brand.entity';
import { BrandsQueryDto, CreateBrandDto, UpdateBrandDto } from './brands.dto';

@Injectable()
export class BrandsService {
  constructor(@InjectRepository(Brand) private readonly repo: Repository<Brand>) {}

  async findAll(q: BrandsQueryDto) {
    const [items, total] = await this.repo.findAndCount({
      where: q.search ? { name: ILike(`%${q.search}%`) } : {},
      order: { name: 'ASC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginate(items, total, q);
  }

  async findOne(id: number) {
    const b = await this.repo.findOne({ where: { id } });
    if (!b) throw new NotFoundException(`Brand #${id} not found`);
    return b;
  }

  create(dto: CreateBrandDto) {
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: number, dto: UpdateBrandDto) {
    const b = await this.findOne(id);
    return this.repo.save(Object.assign(b, dto));
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.repo.delete(id);
    return { message: `Brand #${id} deleted` };
  }
}
