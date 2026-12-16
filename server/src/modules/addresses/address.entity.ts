import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../users/user.entity';

@Entity('addresses')
export class Address extends BaseEntity {
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  user: User;

  @Column()
  userId: number;

  @ApiProperty({ example: 'Uy', description: 'Label: Home, Work…' })
  @Column({ length: 60 })
  title: string;

  @ApiProperty({ example: 'Toshkent' })
  @Column({ length: 80 })
  city: string;

  @ApiProperty({ example: 'Amir Temur koʻchasi, 15' })
  @Column({ length: 255 })
  street: string;

  @ApiPropertyOptional({ example: '24', nullable: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  apartment: string | null;

  @ApiPropertyOptional({ example: '3', nullable: true })
  @Column({ type: 'varchar', length: 10, nullable: true })
  entrance: string | null;

  @ApiPropertyOptional({ example: '5', nullable: true })
  @Column({ type: 'varchar', length: 10, nullable: true })
  floor: string | null;

  @ApiPropertyOptional({ example: 41.311081, nullable: true })
  @Column({ type: 'double precision', nullable: true })
  lat: number | null;

  @ApiPropertyOptional({ example: 69.240562, nullable: true })
  @Column({ type: 'double precision', nullable: true })
  lng: number | null;

  @ApiProperty({ example: true })
  @Column({ default: false })
  isDefault: boolean;
}
