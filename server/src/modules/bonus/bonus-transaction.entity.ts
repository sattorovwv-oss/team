import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { BonusType } from '../../common/enums';
import { User } from '../users/user.entity';

const num = { to: (v: number) => v, from: (v: string) => Number(v) };

@Entity('bonus_transactions')
export class BonusTransaction {
  @ApiProperty({ example: 1 }) @PrimaryGeneratedColumn() id: number;

  @Index() @Column() userId: number;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;

  @ApiProperty({ example: 1490, description: 'Positive = added, negative = spent' })
  @Column({ type: 'bigint', transformer: num }) amount: number;

  @ApiProperty({ example: 11490, description: 'Balance after this transaction' })
  @Column({ type: 'bigint', transformer: num }) balanceAfter: number;

  @ApiProperty({ enum: BonusType, example: BonusType.EARN }) @Column({ type: 'enum', enum: BonusType }) type: BonusType;

  @ApiPropertyOptional({ example: 7, nullable: true }) @Column({ type: 'int', nullable: true }) orderId: number | null;

  @ApiProperty({ example: 'Xarid uchun bonus K-20261216-000007' }) @Column({ length: 255 }) description: string;

  @ApiProperty({ example: '2026-12-16T10:00:00.000Z' }) @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}
