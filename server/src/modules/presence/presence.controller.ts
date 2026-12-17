import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PresenceDto } from './presence.dto';
import { PresenceService } from './presence.service';

@ApiTags('Presence')
@Controller('presence')
export class PresenceController {
  constructor(private readonly presence: PresenceService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Tell where I am in the 3D store and get the other visitors', description: 'No login needed. Kept in memory for 8 seconds.' })
  @ApiOkResponse({ type: [PresenceDto] })
  touch(@Body() me: PresenceDto) {
    return this.presence.touch(me);
  }
}
