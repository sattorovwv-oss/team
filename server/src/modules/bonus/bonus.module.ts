import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BonusTransaction } from './bonus-transaction.entity';
import { BonusController } from './bonus.controller';
import { BonusService } from './bonus.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([BonusTransaction])],
  controllers: [BonusController],
  providers: [BonusService],
  exports: [BonusService],
})
export class BonusModule {}
