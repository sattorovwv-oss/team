import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BannerPlacement } from './banner.entity';

export class CreateBannerDto {
  @ApiProperty({ type: LocalizedTextDto }) @ValidateNested() @Type(() => LocalizedTextDto) title: LocalizedTextDto;
  @ApiPropertyOptional({ type: LocalizedTextDto }) @IsOptional() @ValidateNested() @Type(() => LocalizedTextDto) subtitle?: LocalizedTextDto;
  @ApiProperty({ example: '/uploads/banner-toys.jpg' }) @IsString() image: string;
  @ApiPropertyOptional({ example: '/catalog?categorySlug=oyinchoqlar' }) @IsOptional() @IsString() link?: string;
  @ApiPropertyOptional({ enum: BannerPlacement }) @IsOptional() @IsEnum(BannerPlacement) placement?: BannerPlacement;
  @ApiPropertyOptional({ example: 0 }) @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional({ example: '2026-12-01T00:00:00.000Z' }) @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z' }) @IsOptional() @IsDateString() endsAt?: string;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateBannerDto extends PartialType(CreateBannerDto) {}

export class BannersQueryDto {
  @ApiPropertyOptional({ enum: BannerPlacement }) @IsOptional() @IsEnum(BannerPlacement) placement?: BannerPlacement;
}
