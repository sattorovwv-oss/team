import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';
import { SectionType } from '../../common/enums';

/**
 * A zone of the store floor: "Mevalar", "Sharbatlar", the checkout counters, the scales…
 * Coordinates are in metres on the store plan, origin at the entrance-left corner.
 */
@Entity('sections')
export class Section extends BaseEntity {
  @ApiProperty({ example: 'mevalar' }) @Column({ unique: true, length: 80 }) slug: string;

  @ApiProperty({ type: LocalizedTextDto, example: { uz: 'Mevalar', ru: 'Фрукты', en: 'Fruit' } })
  @Column({ type: 'jsonb' }) name: LocalizedTextDto;

  @ApiProperty({ enum: SectionType, example: SectionType.ZONE })
  @Column({ type: 'enum', enum: SectionType, default: SectionType.ZONE }) type: SectionType;

  @ApiPropertyOptional({ example: '#2e9e44', nullable: true, description: 'Colour on the mini-map' })
  @Column({ type: 'varchar', length: 9, nullable: true }) color: string | null;

  @ApiProperty({ example: 4, description: 'Left edge on the plan, m' }) @Column({ type: 'double precision' }) x: number;
  @ApiProperty({ example: 2, description: 'Top edge on the plan, m' }) @Column({ type: 'double precision' }) y: number;
  @ApiProperty({ example: 8 }) @Column({ type: 'double precision' }) width: number;
  @ApiProperty({ example: 3 }) @Column({ type: 'double precision' }) height: number;

  @ApiProperty({ example: 0 }) @Column({ default: 0 }) sortOrder: number;

  @ApiPropertyOptional({ example: 34, description: 'Active products here (list endpoint only)' })
  productCount?: number;
}
