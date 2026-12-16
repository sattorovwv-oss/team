import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { Product } from '../products/product.entity';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';

@Entity('categories')
export class Category extends BaseEntity {
  @ApiProperty({ example: 'sut-mahsulotlari', description: 'URL-friendly unique key' })
  @Column({ unique: true, length: 120 })
  slug: string;

  @ApiProperty({ type: LocalizedTextDto, example: { uz: 'Sut mahsulotlari', ru: 'Молочные продукты', en: 'Dairy' } })
  @Column({ type: 'jsonb' })
  name: LocalizedTextDto;

  @ApiPropertyOptional({ example: '/uploads/dairy.png', nullable: true })
  @Column({ type: 'varchar', nullable: true })
  image: string | null;

  @ApiPropertyOptional({ example: '#2e9e44', nullable: true, description: 'Category colour (left stripe in the catalog)' })
  @Column({ type: 'varchar', length: 9, nullable: true })
  color: string | null;

  @ApiPropertyOptional({ example: 'milk', description: 'Icon key used by the frontend', nullable: true })
  @Column({ type: 'varchar', length: 60, nullable: true })
  icon: string | null;

  @ApiPropertyOptional({ example: null, nullable: true, description: 'Parent category id; null = top level' })
  @Column({ type: 'int', nullable: true })
  parentId: number | null;

  @ManyToOne(() => Category, (c) => c.children, { onDelete: 'SET NULL', nullable: true })
  parent: Category | null;

  @ApiPropertyOptional({ type: () => [Category], description: 'Sub-categories (only in tree responses)' })
  @OneToMany(() => Category, (c) => c.parent)
  children?: Category[];

  @OneToMany(() => Product, (p) => p.category)
  products?: Product[];

  @ApiProperty({ example: 0, description: 'Smaller numbers show first' })
  @Column({ default: 0 })
  sortOrder: number;

  @ApiProperty({ example: true })
  @Column({ default: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: 42, description: 'Number of active products (list endpoints only)' })
  productCount?: number;
}
