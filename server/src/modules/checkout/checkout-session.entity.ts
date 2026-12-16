import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';
import { CheckoutStatus, PaymentMethod, ProductUnit } from '../../common/enums';
import { User } from '../users/user.entity';

const num = { to: (v: number) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

export class CheckoutLineDto {
  @ApiProperty({ example: 12 }) productId: number;
  @ApiProperty({ type: LocalizedTextDto }) name: LocalizedTextDto;
  @ApiPropertyOptional({ example: '/uploads/flash.jpg', nullable: true }) image: string | null;
  @ApiProperty({ enum: ProductUnit }) unit: ProductUnit;
  @ApiProperty({ example: 10990 }) price: number;
  @ApiProperty({ example: 5 }) quantity: number;
  @ApiProperty({ example: 0 }) freeUnits: number;
  @ApiProperty({ example: 54950, description: 'Receipt line: "5 × 10 990 = 54 950"' }) total: number;
  @ApiProperty({ example: 0 }) savings: number;
  @ApiProperty({ example: true, description: 'Already passed the scanner' }) scanned: boolean;
}

/** One visit to the checkout counter (kassa). */
@Entity('checkout_sessions')
export class CheckoutSession extends BaseEntity {
  @Index() @Column() userId: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;

  @ApiProperty({ enum: CheckoutStatus, example: CheckoutStatus.SCANNING })
  @Column({ type: 'enum', enum: CheckoutStatus, default: CheckoutStatus.SCANNING }) status: CheckoutStatus;

  @ApiPropertyOptional({ example: 1, nullable: true, description: 'Store branch of this counter' })
  @Column({ type: 'int', nullable: true }) storeId: number | null;

  @ApiProperty({ type: [CheckoutLineDto], description: 'Cart lines frozen when the session started' })
  @Column({ type: 'jsonb' }) items: CheckoutLineDto[];

  @ApiProperty({ example: 2, description: 'Scanned lines ("2/9")' }) @Column({ default: 0 }) scannedCount: number;
  @ApiProperty({ example: 9, description: 'All lines' }) @Column() positions: number;

  @ApiProperty({ example: 67940, description: '"Jami" on the screen: sum of scanned lines' })
  @Column({ type: 'bigint', default: 0, transformer: num }) runningTotal: number;

  @ApiProperty({ example: 322905, description: 'Sum of all lines' }) @Column({ type: 'bigint', transformer: num }) subtotal: number;
  @ApiProperty({ example: 21700, description: '"Siz tejadingiz"' }) @Column({ type: 'bigint', transformer: num }) savings: number;

  @ApiPropertyOptional({ enum: [PaymentMethod.CARD, PaymentMethod.CASH, PaymentMethod.APP], nullable: true })
  @Column({ type: 'enum', enum: PaymentMethod, nullable: true }) paymentMethod: PaymentMethod | null;

  @ApiPropertyOptional({ example: 12, nullable: true, description: 'Order created on payment' })
  @Column({ type: 'int', nullable: true }) orderId: number | null;

  @ApiPropertyOptional({ example: '2026-12-16T10:05:00.000Z', nullable: true })
  @Column({ type: 'timestamptz', nullable: true }) paidAt: Date | null;
}
