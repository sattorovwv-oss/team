import { ApiProperty, ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { GraphicsQuality, Lang, Role } from '../../common/enums';

export const PHONE_REGEX = /^\+?\d{9,15}$/;

export class CreateUserDto {
  @ApiProperty({ example: '+998901234567', description: 'Phone number, 9–15 digits, optional +' })
  @Matches(PHONE_REGEX, { message: 'phone must be 9–15 digits, optionally starting with +' })
  phone: string;

  @ApiProperty({ example: 'Aziz Karimov' })
  @IsString()
  @Length(2, 120)
  fullName: string;

  @ApiPropertyOptional({ example: 'aziz@mail.uz' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: 'secret123', minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ enum: Lang, default: Lang.UZ })
  @IsOptional()
  @IsEnum(Lang)
  language?: Lang;
}

export class UpdateProfileDto extends PartialType(PickType(CreateUserDto, ['fullName', 'email', 'language'] as const)) {}

export class AdminUpdateUserDto extends UpdateProfileDto {
  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ example: true, description: 'false blocks the user from logging in' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'secret123' })
  @IsString()
  currentPassword: string;

  @ApiProperty({ example: 'newSecret456', minLength: 6 })
  @IsString()
  @MinLength(6)
  newPassword: string;
}

export class UsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Search by name, phone or email', example: 'Aziz' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;
}

export class UserSettingsDto {
  @ApiProperty({ enum: Lang, example: Lang.UZ, description: 'Til (same as profile language)' }) @IsEnum(Lang) language: Lang;
  @ApiProperty({ example: 70, minimum: 0, maximum: 100, description: 'Tovush balandligi, %' }) @IsInt() @Min(0) @Max(100) volume: number;
  @ApiProperty({ example: true, description: 'Doʻkon musiqasi' }) @IsBoolean() music: boolean;
  @ApiProperty({ example: 100, minimum: 10, maximum: 300, description: 'Sichqoncha sezgirligi, %' }) @IsInt() @Min(10) @Max(300) mouseSensitivity: number;
  @ApiProperty({ example: false, description: 'Yuqori va pastni almashtirish' }) @IsBoolean() invertY: boolean;
  @ApiProperty({ example: true, description: 'Yurganda kamera tebranishi' }) @IsBoolean() cameraShake: boolean;
  @ApiProperty({ enum: GraphicsQuality, example: GraphicsQuality.MEDIUM, description: 'Tasvir sifati' }) @IsEnum(GraphicsQuality) graphicsQuality: GraphicsQuality;
}

export class UpdateSettingsDto extends PartialType(UserSettingsDto) {}
