import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { BaseEntity } from '../../common/entities/base.entity';

export enum BannerPlacement {
  HOME_SLIDER = 'home_slider',
  HOME_MIDDLE = 'home_middle',
  CATEGORY = 'category',
}

@Entity('banners')
export class Banner extends BaseEntity {
  @ApiProperty({ type: LocalizedTextDto, example: { uz: 'Oʻyinchoqlarga chegirmalar', ru: 'Скидки на игрушки', en: 'Toy sale' } })
  @Column({ type: 'jsonb' }) title: LocalizedTextDto;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true })
  @Column({ type: 'jsonb', nullable: true }) subtitle: LocalizedTextDto | null;

  @ApiProperty({ example: '/uploads/banner-toys.jpg' }) @Column() image: string;

  @ApiPropertyOptional({ example: '/catalog?categorySlug=oyinchoqlar', nullable: true, description: 'Where a click leads' })
  @Column({ type: 'varchar', nullable: true }) link: string | null;

  @ApiProperty({ enum: BannerPlacement, example: BannerPlacement.HOME_SLIDER })
  @Column({ type: 'enum', enum: BannerPlacement, default: BannerPlacement.HOME_SLIDER }) placement: BannerPlacement;

  @ApiProperty({ example: 0 }) @Column({ default: 0 }) sortOrder: number;

  @ApiPropertyOptional({ example: '2026-12-01T00:00:00.000Z', nullable: true, description: 'Shown from (empty = now)' })
  @Column({ type: 'timestamptz', nullable: true }) startsAt: Date | null;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z', nullable: true, description: 'Shown until (empty = forever)' })
  @Column({ type: 'timestamptz', nullable: true }) endsAt: Date | null;

  @ApiProperty({ example: true }) @Column({ default: true }) isActive: boolean;
}
