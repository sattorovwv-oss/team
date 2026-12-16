import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Address } from './address.entity';
import { CreateAddressDto, UpdateAddressDto } from './addresses.dto';

@Injectable()
export class AddressesService {
  constructor(@InjectRepository(Address) private readonly repo: Repository<Address>) {}

  findAll(userId: number) {
    return this.repo.find({ where: { userId }, order: { isDefault: 'DESC', id: 'DESC' } });
  }

  async findOne(userId: number, id: number) {
    const a = await this.repo.findOne({ where: { id, userId } });
    if (!a) throw new NotFoundException(`Address #${id} not found`);
    return a;
  }

  async create(userId: number, dto: CreateAddressDto) {
    const first = (await this.repo.count({ where: { userId } })) === 0;
    if (dto.isDefault) await this.repo.update({ userId }, { isDefault: false });
    return this.repo.save(this.repo.create({ ...dto, userId, isDefault: dto.isDefault || first }));
  }

  async update(userId: number, id: number, dto: UpdateAddressDto) {
    const a = await this.findOne(userId, id);
    if (dto.isDefault) await this.repo.update({ userId }, { isDefault: false });
    Object.assign(a, dto);
    return this.repo.save(a);
  }

  async remove(userId: number, id: number) {
    await this.findOne(userId, id);
    await this.repo.delete(id);
    return { message: `Address #${id} deleted` };
  }
}
