import { ApiProperty } from '@nestjs/swagger';
import { CreateDateColumn, Entity, ManyToOne, PrimaryColumn } from 'typeorm';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

@Entity('favorites')
export class Favorite {
  @PrimaryColumn() userId: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;

  @ApiProperty({ example: 1 })
  @PrimaryColumn() productId: number;

  @ApiProperty({ type: () => Product })
  @ManyToOne(() => Product, { onDelete: 'CASCADE' }) product: Product;

  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' })
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
