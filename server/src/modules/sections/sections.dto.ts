import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, Matches, Min, ValidateNested } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { SectionType } from '../../common/enums';
import { SLUG_REGEX } from '../categories/categories.dto';
import { Section } from './section.entity';

export class CreateSectionDto {
  @ApiProperty({ example: 'mevalar' }) @Matches(SLUG_REGEX) slug: string;
  @ApiProperty({ type: LocalizedTextDto }) @ValidateNested() @Type(() => LocalizedTextDto) name: LocalizedTextDto;
  @ApiPropertyOptional({ enum: SectionType }) @IsOptional() @IsEnum(SectionType) type?: SectionType;
  @ApiPropertyOptional({ example: '#2e9e44' }) @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/) color?: string;
  @ApiProperty({ example: 4 }) @IsNumber() @Min(0) x: number;
  @ApiProperty({ example: 2 }) @IsNumber() @Min(0) y: number;
  @ApiProperty({ example: 8 }) @IsNumber() @Min(0.1) width: number;
  @ApiProperty({ example: 3 }) @IsNumber() @Min(0.1) height: number;
  @ApiPropertyOptional({ example: 0 }) @IsOptional() @IsInt() sortOrder?: number;
}

export class UpdateSectionDto extends PartialType(CreateSectionDto) {}

export class StoreMapDto {
  @ApiProperty({ example: 40, description: 'Plan width, m' }) width: number;
  @ApiProperty({ example: 28, description: 'Plan height, m' }) height: number;
  @ApiProperty({ type: [Section] }) sections: Section[];
}

export class ProductLocationDto {
  @ApiProperty({ example: 12 }) productId: number;
  @ApiProperty({ type: Section, nullable: true }) section: Section | null;
  @ApiPropertyOptional({ example: 'A2-3', nullable: true }) shelf: string | null;
  @ApiProperty({ example: { x: 8, y: 3.5 }, nullable: true, description: 'Point to walk to (centre of the zone); null if unknown' })
  target: { x: number; y: number } | null;
  @ApiProperty({ example: { x: 30, y: 25 }, nullable: true, description: 'Nearest checkout counter — for "Kassagacha yoʻlni koʻrsatish"' })
  checkout: { x: number; y: number } | null;
}
