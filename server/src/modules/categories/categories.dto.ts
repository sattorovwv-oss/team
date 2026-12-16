import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Matches, ValidateNested } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class CreateCategoryDto {
  @ApiProperty({ example: 'sut-mahsulotlari' })
  @Matches(SLUG_REGEX, { message: 'slug: lowercase letters, digits and dashes only' })
  @Length(2, 120)
  slug: string;

  @ApiProperty({ type: LocalizedTextDto })
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  name: LocalizedTextDto;

  @ApiPropertyOptional({ example: '/uploads/dairy.png' }) @IsOptional() @IsString() image?: string;
  @ApiPropertyOptional({ example: 'milk' }) @IsOptional() @IsString() @Length(1, 60) icon?: string;
  @ApiPropertyOptional({ example: '#2e9e44' }) @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'color must be like #2e9e44' }) color?: string;
  @ApiPropertyOptional({ example: null, description: 'Parent category id' }) @IsOptional() @IsInt() parentId?: number | null;
  @ApiPropertyOptional({ example: 0 }) @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class CategoriesQueryDto {
  @ApiPropertyOptional({ type: Boolean, default: false, description: 'true → nested tree (children inside parents)' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  tree?: boolean;

  @ApiPropertyOptional({ description: 'Only children of this category (flat mode)', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parentId?: number;

  @ApiPropertyOptional({ type: Boolean, default: false, description: '[Admin] include inactive categories' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeInactive?: boolean;
}
