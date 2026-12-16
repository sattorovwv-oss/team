import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { paginate } from '../../common/dto/pagination.dto';
import { DEFAULT_SETTINGS, User } from './user.entity';
import { AdminUpdateUserDto, ChangePasswordDto, CreateUserDto, UpdateProfileDto, UpdateSettingsDto, UsersQueryDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  async create(dto: CreateUserDto, extra: Partial<User> = {}) {
    if (await this.repo.exist({ where: { phone: dto.phone } })) {
      throw new ConflictException('This phone number is already registered');
    }
    const user = this.repo.create({ ...dto, ...extra, password: await bcrypt.hash(dto.password, 10) });
    const saved = await this.repo.save(user);
    return this.findOne(saved.id);
  }

  findByPhoneWithPassword(phone: string) {
    return this.repo.createQueryBuilder('u').addSelect('u.password').where('u.phone = :phone', { phone }).getOne();
  }

  async findAll(q: UsersQueryDto) {
    const qb = this.repo.createQueryBuilder('u');
    if (q.search) {
      qb.andWhere('(u.fullName ILIKE :s OR u.phone ILIKE :s OR u.email ILIKE :s)', { s: `%${q.search}%` });
    }
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.isActive !== undefined) qb.andWhere('u.isActive = :a', { a: q.isActive });
    const [items, total] = await qb
      .orderBy('u.id', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return paginate(items, total, q);
  }

  async findOne(id: number) {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  async update(id: number, dto: UpdateProfileDto | AdminUpdateUserDto) {
    const user = await this.findOne(id);
    Object.assign(user, dto);
    return this.repo.save(user);
  }

  async changePassword(id: number, dto: ChangePasswordDto) {
    const user = await this.repo.createQueryBuilder('u').addSelect('u.password').where('u.id = :id', { id }).getOne();
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.password))) {
      throw new BadRequestException('Current password is wrong');
    }
    await this.repo.update(id, { password: await bcrypt.hash(dto.newPassword, 10) });
    return { message: 'Password changed' };
  }

  async getSettings(id: number) {
    const u = await this.findOne(id);
    return { language: u.language, ...DEFAULT_SETTINGS, ...u.settings };
  }

  async updateSettings(id: number, dto: UpdateSettingsDto) {
    const u = await this.findOne(id);
    const { language, ...rest } = dto;
    await this.repo.update(id, { settings: { ...u.settings, ...rest }, ...(language ? { language } : {}) });
    return this.getSettings(id);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.repo.delete(id);
    return { message: `User #${id} deleted` };
  }

}
