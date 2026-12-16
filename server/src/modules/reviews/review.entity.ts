import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

@Entity('reviews')
@Unique(['userId', 'productId'])
export class Review extends BaseEntity {
  @ApiProperty({ example: 3 }) @Column() userId: number;
  @ApiPropertyOptional({ type: () => User })
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @ApiProperty({ example: 1 }) @Column() productId: number;
  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  product: Product;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @Column({ type: 'smallint' })
  rating: number;

  @ApiPropertyOptional({ example: 'Juda mazali, yangi!', nullable: true })
  @Column({ type: 'text', nullable: true })
  comment: string | null;
}
