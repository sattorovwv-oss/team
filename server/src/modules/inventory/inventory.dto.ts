import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsEnum, IsInt, IsNumber, IsOptional, IsPositive, IsString, Length, NotEquals, ValidateNested } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { Product } from '../products/product.entity';
import { StockReason } from './stock-movement.entity';

export class RestockLineDto {
  @ApiProperty({ example: 14 }) @IsInt() productId: number;
  @ApiProperty({ example: 12, description: 'Amount put on the shelf (pieces or kg, a multiple of weightStep)' })
  @IsNumber({ maxDecimalPlaces: 3 }) @IsPositive()
  quantity: number;
}

export class RestockDto {
  @ApiProperty({ type: [RestockLineDto], description: 'What came out of the box' })
  @ValidateNested({ each: true }) @Type(() => RestockLineDto) @ArrayMinSize(1) @ArrayMaxSize(50)
  items: RestockLineDto[];

  @ApiPropertyOptional({ example: 'Ertalabki yetkazib berish' }) @IsOptional() @IsString() @Length(1, 255)
  note?: string;
}

export class AdjustStockDto {
  @ApiProperty({ example: 14 }) @IsInt() productId: number;
  @ApiProperty({ example: -2, description: 'Change; negative removes (damaged, expired, counted wrong)' })
  @IsNumber({ maxDecimalPlaces: 3 }) @NotEquals(0)
  delta: number;
  @ApiProperty({ enum: [StockReason.ADJUST, StockReason.WRITE_OFF], example: StockReason.WRITE_OFF })
  @IsEnum(StockReason)
  reason: StockReason;
  @ApiProperty({ example: 'Muddati oʻtgan' }) @IsString() @Length(2, 255) note: string;
}

export class LowStockQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 9, description: 'Only this store section' }) @IsOptional() @Type(() => Number) @IsInt()
  sectionId?: number;
}

export class MovementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 14 }) @IsOptional() @Type(() => Number) @IsInt() productId?: number;
  @ApiPropertyOptional({ enum: StockReason }) @IsOptional() @IsEnum(StockReason) reason?: StockReason;
}

export class LowStockItemDto extends Product {
  @ApiProperty({ example: 0.75, description: 'stock / minStock; 0 = empty shelf' }) fill: number;
  @ApiProperty({ example: 'low', enum: ['empty', 'low'] }) level: 'empty' | 'low';
}

export class SectionStockDto {
  @ApiProperty({ example: 9 }) sectionId: number;
  @ApiProperty({ example: 'oziq-ovqat' }) slug: string;
  @ApiProperty({ type: LocalizedTextDto }) name: LocalizedTextDto;
  @ApiProperty({ example: 8 }) products: number;
  @ApiProperty({ example: 2, description: 'At or below minStock (includes empty)' }) low: number;
  @ApiProperty({ example: 0 }) empty: number;
}

export class InventorySummaryDto {
  @ApiProperty({ example: 66 }) products: number;
  @ApiProperty({ example: 7 }) low: number;
  @ApiProperty({ example: 2 }) empty: number;
  @ApiProperty({ example: 5412000, description: 'Stock value at shelf prices, soʻm' }) stockValue: number;
  @ApiProperty({ type: [SectionStockDto] }) sections: SectionStockDto[];
}

export class RestockResultDto {
  @ApiProperty({ example: 2 }) restocked: number;
  @ApiProperty({ type: [Product] }) products: Product[];
}
