import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { PaginationQueryDto, paginate } from '../../common/dto/pagination.dto';
import { BonusType } from '../../common/enums';
import { User } from '../users/user.entity';
import { BonusTransaction } from './bonus-transaction.entity';

export const SIGNUP_GIFT = 10000;

@Injectable()
export class BonusService {
  /** Percent of a paid order returned as bonus. */
  readonly rate: number;

  constructor(
    @InjectRepository(BonusTransaction) private readonly repo: Repository<BonusTransaction>,
    private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.rate = Number(config.get('BONUS_RATE', 1));
  }

  earnFor(total: number) {
    return Math.floor((total * this.rate) / 100);
  }

  /** Changes the balance inside an existing transaction. Throws if it would go negative. */
  async apply(em: EntityManager, userId: number, amount: number, type: BonusType, description: string, orderId: number | null = null) {
    if (amount === 0) return;
    const user = await em.createQueryBuilder(User, 'u').setLock('pessimistic_write').where('u.id = :userId', { userId }).getOne();
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    const balanceAfter = user.bonusBalance + amount;
    if (balanceAfter < 0) throw new BadRequestException(`Not enough bonus: balance ${user.bonusBalance}`);
    await em.update(User, userId, { bonusBalance: balanceAfter });
    await em.insert(BonusTransaction, { userId, amount, balanceAfter, type, description, orderId });
  }

  gift(userId: number) {
    return this.dataSource.transaction((em) => this.apply(em, userId, SIGNUP_GIFT, BonusType.GIFT, 'Korzinka plus: 10 000 bonus sovgʻa'));
  }

  async mine(userId: number, q: PaginationQueryDto) {
    const user = await this.dataSource.getRepository(User).findOneByOrFail({ id: userId });
    const [items, total] = await this.repo.findAndCount({ where: { userId }, order: { id: 'DESC' }, skip: (q.page - 1) * q.limit, take: q.limit });
    return { balance: user.bonusBalance, rate: this.rate, ...paginate(items, total, q) };
  }

  adjust(userId: number, amount: number, description: string) {
    return this.dataSource.transaction(async (em) => {
      await this.apply(em, userId, amount, BonusType.ADJUST, description);
      return em.findOneByOrFail(User, { id: userId });
    });
  }
}
