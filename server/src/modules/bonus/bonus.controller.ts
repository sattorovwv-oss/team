import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly, Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ErrorResponseDto } from '../../common/dto/responses.dto';
import { User } from '../users/user.entity';
import { AdjustBonusDto, MyBonusDto } from './bonus.dto';
import { BonusService } from './bonus.service';

@ApiTags('Bonus')
@Controller('bonus')
export class BonusController {
  constructor(private readonly bonus: BonusService) {}

  @Get('me')
  @Auth()
  @ApiOperation({
    summary: 'My Korzinka plus bonus: balance and history',
    description: '10 000 bonus as a gift on sign-up; 1% of every paid purchase comes back. Spend with `useBonus` at checkout (1 bonus = 1 soʻm).',
  })
  @ApiOkResponse({ type: MyBonusDto })
  mine(@CurrentUser() u: JwtUser, @Query() q: PaginationQueryDto) {
    return this.bonus.mine(u.id, q);
  }

  @Post('adjust')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Add or remove bonus for a user' })
  @ApiOkResponse({ type: User })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Balance would go below zero' })
  adjust(@Body() dto: AdjustBonusDto) {
    return this.bonus.adjust(dto.userId, dto.amount, dto.description);
  }
}
