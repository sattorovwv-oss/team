import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, NotEquals } from 'class-validator';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { BonusTransaction } from './bonus-transaction.entity';

export class MyBonusDto {
  @ApiProperty({ example: 11490 }) balance: number;
  @ApiProperty({ example: 1, description: 'Percent of each paid purchase returned as bonus' }) rate: number;
  @ApiProperty({ type: [BonusTransaction] }) items: BonusTransaction[];
  @ApiProperty({ type: PaginationMetaDto }) meta: PaginationMetaDto;
}

export class AdjustBonusDto {
  @ApiProperty({ example: 3 }) @IsInt() userId: number;
  @ApiProperty({ example: 5000, description: 'Positive adds, negative removes' }) @IsInt() @NotEquals(0) amount: number;
  @ApiProperty({ example: 'Tugʻilgan kun sovgʻasi' }) @IsString() @Length(2, 255) description: string;
}
