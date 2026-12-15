import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsLatitude, IsLongitude, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateStoreDto {
  @ApiProperty({ example: 'Chilonzor filiali' }) @IsString() @Length(2, 120) name: string;
  @ApiProperty({ example: 'Toshkent' }) @IsString() @Length(2, 80) city: string;
  @ApiProperty({ example: 'Bunyodkor shoh koʻchasi, 3' }) @IsString() @Length(3, 255) address: string;
  @ApiProperty({ example: 41.2856 }) @IsLatitude() lat: number;
  @ApiProperty({ example: 69.2034 }) @IsLongitude() lng: number;
  @ApiPropertyOptional({ example: '+998712000000' }) @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional({ example: '08:00' }) @IsOptional() @Matches(TIME, { message: 'openTime must be HH:mm' }) openTime?: string;
  @ApiPropertyOptional({ example: '23:00' }) @IsOptional() @Matches(TIME, { message: 'closeTime must be HH:mm' }) closeTime?: string;
  @ApiPropertyOptional({ example: false }) @IsOptional() @IsBoolean() isOpen24h?: boolean;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() hasPickup?: boolean;
  @ApiPropertyOptional({ example: true }) @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateStoreDto extends PartialType(CreateStoreDto) {}

export class StoresQueryDto {
  @ApiPropertyOptional({ example: 'Toshkent' }) @IsOptional() @IsString() city?: string;
}

export class NearestStoresQueryDto {
  @ApiProperty({ example: 41.3111 }) @Type(() => Number) @IsLatitude() lat: number;
  @ApiProperty({ example: 69.2797 }) @Type(() => Number) @IsLongitude() lng: number;
  @ApiPropertyOptional({ example: 5, default: 5 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit: number = 5;
}
