import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../products/product.entity';
import { Favorite } from './favorite.entity';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite) private readonly repo: Repository<Favorite>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  findAll(userId: number) {
    return this.repo.find({ where: { userId }, relations: { product: { brand: true } }, order: { createdAt: 'DESC' } });
  }

  async add(userId: number, productId: number) {
    if (!(await this.products.exist({ where: { id: productId } }))) {
      throw new NotFoundException(`Product #${productId} not found`);
    }
    await this.repo.upsert({ userId, productId }, ['userId', 'productId']);
    return { message: 'Added to favorites' };
  }

  async remove(userId: number, productId: number) {
    await this.repo.delete({ userId, productId });
    return { message: 'Removed from favorites' };
  }
}
