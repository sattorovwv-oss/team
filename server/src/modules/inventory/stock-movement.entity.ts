import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

export enum StockReason {
  RESTOCK = 'restock',
  ADJUST = 'adjust',
  WRITE_OFF = 'write_off',
}

const num = { to: (v: number) => v, from: (v: string) => Number(v) };

/** Every manual stock change: who put how much on which shelf, and when. Sales are tracked in orders. */
@Entity('stock_movements')
export class StockMovement {
  @ApiProperty({ example: 1 }) @PrimaryGeneratedColumn() id: number;

  @ApiProperty({ example: 14 }) @Index() @Column() productId: number;
  @ManyToOne(() => Product, { onDelete: 'CASCADE' }) product: Product;

  @ApiPropertyOptional({ type: LocalizedTextDto, description: 'Product name at the time (list endpoint)' })
  productName?: LocalizedTextDto;

  @ApiPropertyOptional({ example: 1, nullable: true }) @Column({ type: 'int', nullable: true }) userId: number | null;
  @ManyToOne(() => User, { onDelete: 'SET NULL' }) user: User;

  @ApiPropertyOptional({ example: 'Admin', description: 'Who did it (list endpoint)' })
  userName?: string;

  @ApiProperty({ example: 12, description: 'Positive = put on the shelf, negative = removed' })
  @Column({ type: 'numeric', precision: 12, scale: 3, transformer: num }) delta: number;

  @ApiProperty({ example: 27 }) @Column({ type: 'numeric', precision: 12, scale: 3, transformer: num }) stockAfter: number;

  @ApiProperty({ enum: StockReason, example: StockReason.RESTOCK })
  @Column({ type: 'enum', enum: StockReason }) reason: StockReason;

  @ApiPropertyOptional({ example: 'Ertalabki yetkazib berish', nullable: true })
  @Column({ type: 'varchar', length: 255, nullable: true }) note: string | null;

  @ApiProperty({ example: '2026-12-16T09:30:00.000Z' }) @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
