import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { SLUG_REGEX } from '../categories/categories.dto';

export class CreateBrandDto {
  @ApiProperty({ example: 'Nestle' }) @IsString() @Length(1, 120) name: string;
  @ApiProperty({ example: 'nestle' }) @Matches(SLUG_REGEX) slug: string;
  @ApiPropertyOptional({ example: '/uploads/nestle.png' }) @IsOptional() @IsString() logo?: string;
  @ApiPropertyOptional({ example: 'Shveytsariya' }) @IsOptional() @IsString() @Length(1, 80) country?: string;
}

export class UpdateBrandDto extends PartialType(CreateBrandDto) {}

export class BrandsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'nes', description: 'Search by name' })
  @IsOptional()
  @IsString()
  search?: string;
}
