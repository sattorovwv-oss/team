import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';
import { DeliveryType, OrderStatus, PaymentMethod, PaymentStatus, ProductUnit } from '../../common/enums';
import { Product } from '../products/product.entity';
import { Store } from '../stores/store.entity';
import { User } from '../users/user.entity';

const num = { to: (v: number) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

export class AddressSnapshotDto {
  @ApiProperty({ example: 'Toshkent' }) city: string;
  @ApiProperty({ example: 'Amir Temur koʻchasi, 15' }) street: string;
  @ApiPropertyOptional({ example: '24' }) apartment?: string | null;
  @ApiPropertyOptional({ example: '3' }) entrance?: string | null;
  @ApiPropertyOptional({ example: '5' }) floor?: string | null;
  @ApiPropertyOptional({ example: 41.311081 }) lat?: number | null;
  @ApiPropertyOptional({ example: 69.240562 }) lng?: number | null;
}

@Entity('orders')
export class Order extends BaseEntity {
  @ApiProperty({ example: 'K-20261215-000012', description: 'Human-friendly order number' })
  @Column({ unique: true, length: 30 }) number: string;

  @ApiProperty({ example: 3 }) @Column() userId: number;
  @ApiPropertyOptional({ type: () => User }) @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.NEW })
  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.NEW }) status: OrderStatus;

  @ApiProperty({ enum: DeliveryType }) @Column({ type: 'enum', enum: DeliveryType }) deliveryType: DeliveryType;

  @ApiPropertyOptional({ type: AddressSnapshotDto, nullable: true, description: 'Copy of the delivery address (delivery only)' })
  @Column({ type: 'jsonb', nullable: true }) address: AddressSnapshotDto | null;

  @ApiPropertyOptional({ example: 1, nullable: true, description: 'Pickup branch (pickup only)' })
  @Column({ type: 'int', nullable: true }) storeId: number | null;
  @ApiPropertyOptional({ type: () => Store }) @ManyToOne(() => Store, { onDelete: 'SET NULL', nullable: true }) store: Store | null;

  @ApiProperty({ enum: PaymentMethod }) @Column({ type: 'enum', enum: PaymentMethod }) paymentMethod: PaymentMethod;
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PENDING })
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING }) paymentStatus: PaymentStatus;

  @ApiProperty({ example: '+998901234567', description: 'Contact phone for the courier' })
  @Column({ length: 20 }) contactPhone: string;

  @ApiPropertyOptional({ example: 'Domofon ishlamaydi, qoʻngʻiroq qiling', nullable: true })
  @Column({ type: 'text', nullable: true }) comment: string | null;

  @ApiPropertyOptional({ example: '2026-12-16T14:00:00.000Z', nullable: true, description: 'Requested delivery / pickup time' })
  @Column({ type: 'timestamptz', nullable: true }) scheduledAt: Date | null;

  @ApiProperty({ example: 41800 }) @Column({ type: 'bigint', transformer: num }) subtotal: number;
  @ApiProperty({ example: 6000, description: 'Saved thanks to discounts' }) @Column({ type: 'bigint', default: 0, transformer: num }) savings: number;
  @ApiProperty({ example: 15000 }) @Column({ type: 'bigint', default: 0, transformer: num }) deliveryFee: number;
  @ApiProperty({ example: 5000, description: 'Paid with bonus, soʻm' }) @Column({ type: 'bigint', default: 0, transformer: num }) bonusUsed: number;
  @ApiProperty({ example: 56800, description: 'subtotal + deliveryFee − bonusUsed' }) @Column({ type: 'bigint', transformer: num }) total: number;
  @ApiProperty({ example: 568, description: 'Bonus credited (when the order is completed)' }) @Column({ type: 'bigint', default: 0, transformer: num }) bonusEarned: number;

  @ApiPropertyOptional({ example: null, nullable: true }) @Column({ type: 'text', nullable: true }) cancelReason: string | null;

  @ApiProperty({ type: () => [OrderItem] })
  @OneToMany(() => OrderItem, (i) => i.order, { cascade: true }) items: OrderItem[];
}

@Entity('order_items')
export class OrderItem extends BaseEntity {
  @Column() orderId: number;
  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE' }) order: Order;

  @ApiPropertyOptional({ example: 1, nullable: true }) @Column({ type: 'int', nullable: true }) productId: number | null;
  @ManyToOne(() => Product, { onDelete: 'SET NULL', nullable: true }) product: Product | null;

  @ApiProperty({ type: LocalizedTextDto, description: 'Name at the moment of purchase' })
  @Column({ type: 'jsonb' }) name: LocalizedTextDto;

  @ApiPropertyOptional({ example: '/uploads/milk-1.jpg', nullable: true })
  @Column({ type: 'varchar', nullable: true }) image: string | null;

  @ApiProperty({ enum: ProductUnit }) @Column({ type: 'enum', enum: ProductUnit }) unit: ProductUnit;
  @ApiProperty({ example: 14900, description: 'Unit price at purchase' }) @Column({ type: 'bigint', transformer: num }) price: number;
  @ApiProperty({ example: 2 }) @Column({ type: 'numeric', precision: 10, scale: 3, transformer: num }) quantity: number;
  @ApiProperty({ example: 0, description: 'Free pieces from a 1+1 promo' }) @Column({ type: 'numeric', precision: 10, scale: 3, default: 0, transformer: num }) freeUnits: number;
  @ApiProperty({ example: 29800 }) @Column({ type: 'bigint', transformer: num }) total: number;
}
