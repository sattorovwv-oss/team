import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AfterLoad, Column, Entity, Index, ManyToOne } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';
import { ProductUnit, PromoType } from '../../common/enums';
import { PROMO_LABELS } from '../../common/pricing';
import { Section } from '../sections/section.entity';
import { Brand } from '../brands/brand.entity';
import { Category } from '../categories/category.entity';

const int = { to: (v: number) => v, from: (v: string | null) => (v === null ? null : Number(v)) };

@Entity('products')
export class Product extends BaseEntity {
  @ApiProperty({ example: 'sut-3-2-1l' })
  @Column({ unique: true, length: 160 })
  slug: string;

  @ApiProperty({ type: LocalizedTextDto, example: { uz: 'Sut 3,2%', ru: 'Молоко 3,2%', en: 'Milk 3.2%' } })
  @Column({ type: 'jsonb' })
  name: LocalizedTextDto;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true })
  @Column({ type: 'jsonb', nullable: true })
  description: LocalizedTextDto | null;

  @ApiProperty({ example: 14900, description: 'Current price in soʻm (per piece, or per kg/l when unit is kg/l)' })
  @Index()
  @Column({ type: 'bigint', transformer: int })
  price: number;

  @ApiPropertyOptional({ example: 17900, nullable: true, description: 'Price before discount; null = no discount' })
  @Column({ type: 'bigint', nullable: true, transformer: int })
  oldPrice: number | null;

  @ApiProperty({ example: 17, description: 'Discount % calculated from oldPrice (0 when none)' })
  discountPercent: number;

  @ApiProperty({ enum: ProductUnit, example: ProductUnit.PIECE, description: '`kg` = weighed item, price is soʻm / kg' })
  @Column({ type: 'enum', enum: ProductUnit, default: ProductUnit.PIECE })
  unit: ProductUnit;

  @ApiProperty({ enum: PromoType, example: PromoType.NONE, description: 'Promo badge. `one_plus_one`: every 2nd piece is free in cart/checkout' })
  @Index()
  @Column({ type: 'enum', enum: PromoType, default: PromoType.NONE })
  promoType: PromoType;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true, example: { uz: 'Super narx', ru: 'Супер цена', en: 'Super price' }, description: 'Text for the promo badge (null when none)' })
  promoLabel: LocalizedTextDto | null;

  @ApiProperty({ example: 1, description: 'Quantity step: 1 for pieces, 0.5 for weighed goods ("0,5 kg olish")' })
  @Column({ type: 'numeric', precision: 6, scale: 3, default: 1, transformer: int })
  weightStep: number;

  @ApiPropertyOptional({ example: 3, nullable: true, description: 'Store zone where the product stands (see /sections)' })
  @Column({ type: 'int', nullable: true })
  sectionId: number | null;

  @ApiPropertyOptional({ type: () => Section })
  @ManyToOne(() => Section, { onDelete: 'SET NULL', nullable: true })
  section: Section | null;

  @ApiPropertyOptional({ example: 'A2-3', nullable: true, description: 'Shelf / rack code inside the zone' })
  @Column({ type: 'varchar', length: 20, nullable: true })
  shelf: string | null;

  @ApiPropertyOptional({ example: '1 l', nullable: true, description: 'Pack size shown on the card: "800 g", "1 l", "10 dona"' })
  @Column({ type: 'varchar', length: 40, nullable: true })
  size: string | null;

  @ApiPropertyOptional({ example: '4780001234567', nullable: true })
  @Column({ type: 'varchar', length: 32, nullable: true, unique: true })
  barcode: string | null;

  @ApiProperty({ type: [String], example: ['/uploads/milk-1.jpg'] })
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  images: string[];

  @ApiProperty({ example: 120, description: 'Units (or kg) in stock' })
  @Column({ type: 'numeric', precision: 12, scale: 3, default: 0, transformer: int })
  stock: number;

  @ApiProperty({ example: 20, description: 'Shelf alert level: at or below this the shelf shows as low on the admin map' })
  @Column({ type: 'numeric', precision: 12, scale: 3, default: 20, transformer: int })
  minStock: number;

  @ApiPropertyOptional({ example: 1 }) @Column({ type: 'int', nullable: true }) categoryId: number | null;
  @ApiPropertyOptional({ type: () => Category })
  @ManyToOne(() => Category, (c) => c.products, { onDelete: 'SET NULL', nullable: true })
  category: Category | null;

  @ApiPropertyOptional({ example: 1 }) @Column({ type: 'int', nullable: true }) brandId: number | null;
  @ApiPropertyOptional({ type: () => Brand })
  @ManyToOne(() => Brand, { onDelete: 'SET NULL', nullable: true })
  brand: Brand | null;

  @ApiProperty({ example: 4.6, description: 'Average review rating (0–5)' })
  @Column({ type: 'numeric', precision: 2, scale: 1, default: 0, transformer: int })
  rating: number;

  @ApiProperty({ example: 12 })
  @Column({ default: 0 })
  reviewCount: number;

  @ApiProperty({ example: false, description: 'Show the "New" badge' })
  @Column({ default: false })
  isNew: boolean;

  @ApiProperty({ example: true, description: 'Hidden from the shop when false' })
  @Column({ default: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: false, description: 'Whether the current user favorited it (only with a token)' })
  isFavorite?: boolean;

  @AfterLoad()
  computeDiscount() {
    this.promoLabel = PROMO_LABELS[this.promoType] ?? null;
    this.discountPercent =
      this.oldPrice && this.oldPrice > this.price ? Math.round((1 - this.price / this.oldPrice) * 100) : 0;
  }
}
