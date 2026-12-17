import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TalkAnswerDto, TalkDto } from './talk.dto';
import { TalkService } from './talk.service';

@ApiTags('Talk')
@Controller('talk')
export class TalkController {
  constructor(private readonly talk: TalkService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Send messages to visitors nearby and get mine', description: 'No login needed. Kept in memory only.' })
  @ApiOkResponse({ type: TalkAnswerDto })
  exchange(@Body() dto: TalkDto) {
    return this.talk.exchange(dto);
  }
}
