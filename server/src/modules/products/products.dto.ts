import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ProductUnit, PromoType, SortOrder } from '../../common/enums';
import { SLUG_REGEX } from '../categories/categories.dto';

const toBool = ({ value }: { value: unknown }) => value === 'true' || value === true;

export class CreateProductDto {
  @ApiProperty({ example: 'sut-3-2-1l' }) @Matches(SLUG_REGEX) @Length(2, 160) slug: string;

  @ApiProperty({ type: LocalizedTextDto })
  @ValidateNested() @Type(() => LocalizedTextDto)
  name: LocalizedTextDto;

  @ApiPropertyOptional({ type: LocalizedTextDto })
  @IsOptional() @ValidateNested() @Type(() => LocalizedTextDto)
  description?: LocalizedTextDto;

  @ApiProperty({ example: 14900, description: 'soʻm' }) @IsInt() @Min(0) price: number;

  @ApiPropertyOptional({ example: 17900, nullable: true, description: 'Old price (must be higher than price to show a discount)' })
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(0)
  oldPrice?: number | null;

  @ApiPropertyOptional({ enum: ProductUnit, default: ProductUnit.PIECE }) @IsOptional() @IsEnum(ProductUnit) unit?: ProductUnit;
  @ApiPropertyOptional({ example: '1 l' }) @IsOptional() @IsString() @Length(1, 40) size?: string;
  @ApiPropertyOptional({ example: '4780001234567' }) @IsOptional() @IsString() @Length(4, 32) barcode?: string;

  @ApiPropertyOptional({ type: [String], example: ['/uploads/milk-1.jpg'] })
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true })
  images?: string[];

  @ApiPropertyOptional({ example: 120 }) @IsOptional() @IsNumber() @Min(0) stock?: number;
  @ApiPropertyOptional({ example: 20, description: "Alert level for the admin map" }) @IsOptional() @IsNumber() @Min(0) minStock?: number;
  @ApiPropertyOptional({ enum: PromoType, default: PromoType.NONE }) @IsOptional() @IsEnum(PromoType) promoType?: PromoType;
  @ApiPropertyOptional({ example: 0.5, description: 'Quantity step; 0.5 for weighed goods' }) @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) weightStep?: number;
  @ApiPropertyOptional({ example: 3, description: 'Store zone id (/sections)' }) @IsOptional() @IsInt() sectionId?: number;
  @ApiPropertyOptional({ example: 'A2-3' }) @IsOptional() @IsString() @Length(1, 20) shelf?: string;
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() categoryId?: number;
  @ApiPropertyOptional({ example: 1 }) @IsOptional() @IsInt() brandId?: number;
  @ApiPropertyOptional({ example: false }) @IsOptional() @IsBoolean() isNew?: boolean;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class UpdateStockDto {
  @ApiProperty({ example: 50, description: 'New stock amount' })
  @IsNumber() @Min(0)
  stock: number;
}

export const PRODUCT_SORT_FIELDS = ['createdAt', 'price', 'rating', 'discount', 'name'] as const;

export class ProductsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'sut', description: 'Search in name (all 3 languages), slug and barcode' })
  @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 1, description: 'Category id — products of its sub-categories are included' })
  @IsOptional() @Type(() => Number) @IsInt()
  categoryId?: number;

  @ApiPropertyOptional({ example: 'sut-mahsulotlari', description: 'Same as categoryId but by slug' })
  @IsOptional() @IsString()
  categorySlug?: string;

  @ApiPropertyOptional({ example: '1,3', description: 'Comma-separated brand ids' })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',')).map(Number).filter(Boolean))
  @IsInt({ each: true })
  brandIds?: number[];

  @ApiPropertyOptional({ example: 5000 }) @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @ApiPropertyOptional({ example: 50000 }) @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;

  @ApiPropertyOptional({ enum: PromoType, description: 'Only this promo badge, e.g. `super_narx` or `one_plus_one`' })
  @IsOptional() @IsEnum(PromoType)
  promoType?: PromoType;

  @ApiPropertyOptional({ example: 3, description: 'Only products standing in this store zone' })
  @IsOptional() @Type(() => Number) @IsInt()
  sectionId?: number;

  @ApiPropertyOptional({ type: Boolean, description: '"Aksiyadagi mahsulotlar": discounted or with any promo badge' })
  @IsOptional() @Transform(toBool) @IsBoolean()
  onSale?: boolean;

  @ApiPropertyOptional({ type: Boolean, description: 'Only products marked "New"' })
  @IsOptional() @Transform(toBool) @IsBoolean()
  isNew?: boolean;

  @ApiPropertyOptional({ type: Boolean, description: 'Only products with stock > 0' })
  @IsOptional() @Transform(toBool) @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ enum: ProductUnit, description: 'e.g. `kg` for weighed goods' })
  @IsOptional() @IsEnum(ProductUnit)
  unit?: ProductUnit;

  @ApiPropertyOptional({ enum: PRODUCT_SORT_FIELDS, default: 'createdAt' })
  @IsOptional() @IsIn(PRODUCT_SORT_FIELDS)
  sortBy: (typeof PRODUCT_SORT_FIELDS)[number] = 'createdAt';

  @ApiPropertyOptional({ enum: SortOrder, default: SortOrder.DESC })
  @IsOptional() @IsEnum(SortOrder)
  order: SortOrder = SortOrder.DESC;

  @ApiPropertyOptional({ type: Boolean, description: '[Admin] include hidden (inactive) products' })
  @IsOptional() @Transform(toBool) @IsBoolean()
  includeInactive?: boolean;
}
