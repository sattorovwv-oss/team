import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

@Entity('stores')
export class Store extends BaseEntity {
  @ApiProperty({ example: 'Chilonzor filiali' }) @Column({ length: 120 }) name: string;
  @ApiProperty({ example: 'Toshkent' }) @Column({ length: 80 }) city: string;
  @ApiProperty({ example: 'Bunyodkor shoh koʻchasi, 3' }) @Column({ length: 255 }) address: string;
  @ApiProperty({ example: 41.2856 }) @Column({ type: 'double precision' }) lat: number;
  @ApiProperty({ example: 69.2034 }) @Column({ type: 'double precision' }) lng: number;
  @ApiPropertyOptional({ example: '+998712000000', nullable: true }) @Column({ type: 'varchar', length: 20, nullable: true }) phone: string | null;
  @ApiProperty({ example: '08:00', description: 'HH:mm' }) @Column({ length: 5, default: '08:00' }) openTime: string;
  @ApiProperty({ example: '23:00', description: 'HH:mm' }) @Column({ length: 5, default: '23:00' }) closeTime: string;
  @ApiProperty({ example: false }) @Column({ default: false }) isOpen24h: boolean;
  @ApiProperty({ example: true, description: 'Customers can pick up orders here' }) @Column({ default: true }) hasPickup: boolean;
  @ApiProperty({ example: true }) @Column({ default: true }) isActive: boolean;
  @ApiPropertyOptional({ example: 1.8, description: 'Distance in km (only in /stores/nearest)' }) distanceKm?: number;
}
