import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { BonusService } from '../bonus/bonus.service';
import { User } from '../users/user.entity';
import { CreateUserDto } from '../users/users.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly bonus: BonusService,
  ) {}

  async register(dto: CreateUserDto) {
    const user = await this.users.create(dto);
    await this.bonus.gift(user.id);
    return this.issue(await this.users.findOne(user.id));
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByPhoneWithPassword(dto.phone);
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Wrong phone or password');
    }
    if (!user.isActive) throw new UnauthorizedException('Account is blocked');
    return this.issue(await this.users.findOne(user.id));
  }

  private issue(user: User) {
    return {
      accessToken: this.jwt.sign({ sub: user.id, role: user.role }),
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '7d'),
      user,
    };
  }
}
