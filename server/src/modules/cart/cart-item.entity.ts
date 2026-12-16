import { ApiProperty } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

const num = { to: (v: number) => v, from: (v: string) => Number(v) };

@Entity('cart_items')
@Unique(['userId', 'productId'])
export class CartItem extends BaseEntity {
  @Column() userId: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;

  @ApiProperty({ example: 1 }) @Column() productId: number;
  @ApiProperty({ type: () => Product })
  @ManyToOne(() => Product, { onDelete: 'CASCADE' }) product: Product;

  @ApiProperty({ example: 2, description: 'Pieces, or kg/l for weighed goods (e.g. 1.5)' })
  @Column({ type: 'numeric', precision: 10, scale: 3, transformer: num })
  quantity: number;
}
