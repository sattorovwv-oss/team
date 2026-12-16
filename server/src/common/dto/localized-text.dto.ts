import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Text in three languages: Uzbek (required), Russian and English. */
export class LocalizedTextDto {
  @ApiProperty({ example: 'Sut 3,2%', description: 'Oʻzbekcha' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  uz: string;

  @ApiPropertyOptional({ example: 'Молоко 3,2%', description: 'Русский' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  ru?: string;

  @ApiPropertyOptional({ example: 'Milk 3.2%', description: 'English' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  en?: string;
}
