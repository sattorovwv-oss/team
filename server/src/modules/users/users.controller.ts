import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly, Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { User } from './user.entity';
import { AdminUpdateUserDto, ChangePasswordDto, UpdateProfileDto, UpdateSettingsDto, UserSettingsDto, UsersQueryDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @Auth()
  @ApiOperation({ summary: 'My profile' })
  @ApiOkResponse({ type: User })
  me(@CurrentUser() u: JwtUser) {
    return this.users.findOne(u.id);
  }

  @Patch('me')
  @Auth()
  @ApiOperation({ summary: 'Update my profile (name, email, language)' })
  @ApiOkResponse({ type: User })
  updateMe(@CurrentUser() u: JwtUser, @Body() dto: UpdateProfileDto) {
    return this.users.update(u.id, dto);
  }

  @Patch('me/password')
  @Auth()
  @ApiOperation({ summary: 'Change my password' })
  @ApiOkResponse({ type: MessageResponseDto })
  changePassword(@CurrentUser() u: JwtUser, @Body() dto: ChangePasswordDto) {
    return this.users.changePassword(u.id, dto);
  }

  @Get('me/settings')
  @Auth()
  @ApiOperation({ summary: 'My settings (Sozlamalar)', description: 'Language, sound, music, mouse sensitivity, invert Y, camera shake, graphics quality. Defaults are filled in.' })
  @ApiOkResponse({ type: UserSettingsDto })
  settings(@CurrentUser() u: JwtUser) {
    return this.users.getSettings(u.id);
  }

  @Patch('me/settings')
  @Auth()
  @ApiOperation({ summary: 'Change my settings', description: 'Send only what changed. `language` also updates the profile language.' })
  @ApiOkResponse({ type: UserSettingsDto })
  updateSettings(@CurrentUser() u: JwtUser, @Body() dto: UpdateSettingsDto) {
    return this.users.updateSettings(u.id, dto);
  }

  @Get()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] List users', description: 'Search, filter by role/status, paginate.' })
  @ApiPaginatedResponse(User)
  findAll(@Query() q: UsersQueryDto) {
    return this.users.findAll(q);
  }

  @Get(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Get a user' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(id);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a user (role, block/unblock, profile)' })
  @ApiOkResponse({ type: User })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: AdminUpdateUserDto) {
    return this.users.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a user' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.users.remove(id);
  }
}
