import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsLatitude, IsLongitude, IsOptional, IsString, Length } from 'class-validator';

export class CreateAddressDto {
  @ApiProperty({ example: 'Uy' }) @IsString() @Length(1, 60) title: string;
  @ApiProperty({ example: 'Toshkent' }) @IsString() @Length(2, 80) city: string;
  @ApiProperty({ example: 'Amir Temur koʻchasi, 15' }) @IsString() @Length(3, 255) street: string;
  @ApiPropertyOptional({ example: '24' }) @IsOptional() @IsString() @Length(1, 20) apartment?: string;
  @ApiPropertyOptional({ example: '3' }) @IsOptional() @IsString() @Length(1, 10) entrance?: string;
  @ApiPropertyOptional({ example: '5' }) @IsOptional() @IsString() @Length(1, 10) floor?: string;
  @ApiPropertyOptional({ example: 41.311081 }) @IsOptional() @IsLatitude() lat?: number;
  @ApiPropertyOptional({ example: 69.240562 }) @IsOptional() @IsLongitude() lng?: number;
  @ApiPropertyOptional({ example: true, description: 'Make this the default delivery address' })
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}
