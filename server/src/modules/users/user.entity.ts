import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Lang, Role } from '../../common/enums';

@Entity('users')
export class User extends BaseEntity {
  @ApiProperty({ example: '+998901234567' })
  @Column({ unique: true, length: 20 })
  phone: string;

  @ApiProperty({ example: 'Aziz Karimov' })
  @Column({ length: 120 })
  fullName: string;

  @ApiPropertyOptional({ example: 'aziz@mail.uz', nullable: true })
  @Column({ type: 'varchar', length: 160, nullable: true, unique: true })
  email: string | null;

  @Column({ select: false })
  password: string;

  @ApiProperty({ enum: Role, example: Role.CUSTOMER })
  @Column({ type: 'enum', enum: Role, default: Role.CUSTOMER })
  role: Role;

  @ApiProperty({ enum: Lang, example: Lang.UZ, description: 'Preferred interface language' })
  @Column({ type: 'enum', enum: Lang, default: Lang.UZ })
  language: Lang;

  @ApiProperty({ example: true })
  @Column({ default: true })
  isActive: boolean;
}
