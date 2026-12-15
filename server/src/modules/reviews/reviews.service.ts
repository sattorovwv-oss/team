import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationQueryDto, paginate } from '../../common/dto/pagination.dto';
import { JwtUser } from '../../common/decorators';
import { Role } from '../../common/enums';
import { Product } from '../products/product.entity';
import { Review } from './review.entity';
import { CreateReviewDto } from './reviews.dto';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly repo: Repository<Review>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  async list(productId: number, q: PaginationQueryDto) {
    const [items, total] = await this.repo.findAndCount({
      where: { productId },
      relations: { user: true },
      select: { user: { id: true, fullName: true } },
      order: { id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginate(items, total, q);
  }

  /** One review per user per product: posting again updates it. */
  async upsert(userId: number, productId: number, dto: CreateReviewDto) {
    if (!(await this.products.exist({ where: { id: productId } }))) {
      throw new NotFoundException(`Product #${productId} not found`);
    }
    let review = await this.repo.findOne({ where: { userId, productId } });
    review = this.repo.merge(review ?? this.repo.create({ userId, productId }), dto);
    const saved = await this.repo.save(review);
    await this.recalc(productId);
    return saved;
  }

  async remove(user: JwtUser, id: number) {
    const r = await this.repo.findOne({ where: { id } });
    if (!r) throw new NotFoundException(`Review #${id} not found`);
    if (r.userId !== user.id && user.role !== Role.ADMIN) throw new ForbiddenException('Not your review');
    await this.repo.delete(id);
    await this.recalc(r.productId);
    return { message: `Review #${id} deleted` };
  }

  private async recalc(productId: number) {
    const { avg, cnt } = await this.repo
      .createQueryBuilder('r')
      .select('COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0)', 'avg')
      .addSelect('COUNT(*)', 'cnt')
      .where('r.productId = :productId', { productId })
      .getRawOne();
    await this.products.update(productId, { rating: Number(avg), reviewCount: Number(cnt) });
  }
}
