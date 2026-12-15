import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Store } from './store.entity';
import { CreateStoreDto, NearestStoresQueryDto, StoresQueryDto, UpdateStoreDto } from './stores.dto';

@Injectable()
export class StoresService {
  constructor(@InjectRepository(Store) private readonly repo: Repository<Store>) {}

  findAll(q: StoresQueryDto) {
    return this.repo.find({ where: { isActive: true, ...(q.city ? { city: q.city } : {}) }, order: { name: 'ASC' } });
  }

  /** Haversine distance, nearest first. */
  async nearest(q: NearestStoresQueryDto) {
    const { entities, raw } = await this.repo
      .createQueryBuilder('s')
      .addSelect(
        `6371 * acos(LEAST(1, cos(radians(:lat)) * cos(radians(s.lat)) * cos(radians(s.lng) - radians(:lng)) + sin(radians(:lat)) * sin(radians(s.lat))))`,
        'distance',
      )
      .where('s.isActive = true')
      .setParameters({ lat: q.lat, lng: q.lng })
      .orderBy('distance', 'ASC')
      .limit(q.limit)
      .getRawAndEntities();
    return entities.map((s, i) => Object.assign(s, { distanceKm: Math.round(raw[i].distance * 10) / 10 }));
  }

  async findOne(id: number) {
    const s = await this.repo.findOne({ where: { id } });
    if (!s) throw new NotFoundException(`Store #${id} not found`);
    return s;
  }

  create(dto: CreateStoreDto) {
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: number, dto: UpdateStoreDto) {
    return this.repo.save(Object.assign(await this.findOne(id), dto));
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.repo.delete(id);
    return { message: `Store #${id} deleted` };
  }
}
