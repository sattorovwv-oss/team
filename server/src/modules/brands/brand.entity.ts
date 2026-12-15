import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

@Entity('brands')
export class Brand extends BaseEntity {
  @ApiProperty({ example: 'Nestle' })
  @Column({ unique: true, length: 120 })
  name: string;

  @ApiProperty({ example: 'nestle' })
  @Column({ unique: true, length: 120 })
  slug: string;

  @ApiPropertyOptional({ example: '/uploads/nestle.png', nullable: true })
  @Column({ type: 'varchar', nullable: true })
  logo: string | null;

  @ApiPropertyOptional({ example: 'Shveytsariya', nullable: true })
  @Column({ type: 'varchar', length: 80, nullable: true })
  country: string | null;
}
