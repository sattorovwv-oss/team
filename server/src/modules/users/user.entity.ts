import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { GraphicsQuality, Lang, Role } from '../../common/enums';

export interface UserSettings {
  volume: number;
  music: boolean;
  mouseSensitivity: number;
  invertY: boolean;
  cameraShake: boolean;
  graphicsQuality: GraphicsQuality;
}

export const DEFAULT_SETTINGS: UserSettings = {
  volume: 70,
  music: true,
  mouseSensitivity: 100,
  invertY: false,
  cameraShake: true,
  graphicsQuality: GraphicsQuality.MEDIUM,
};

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

  @ApiProperty({ example: 10000, description: 'Korzinka plus bonus balance (1 bonus = 1 soʻm)' })
  @Column({ type: 'bigint', default: 0, transformer: { to: (v: number) => v, from: (v: string) => Number(v) } })
  bonusBalance: number;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  settings: Partial<UserSettings>;
}
