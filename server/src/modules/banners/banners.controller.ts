import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Banner } from './banner.entity';
import { BannersQueryDto, CreateBannerDto, UpdateBannerDto } from './banners.dto';
import { BannersService } from './banners.service';

@ApiTags('Banners')
@Controller('banners')
export class BannersController {
  constructor(private readonly banners: BannersService) {}

  @Get()
  @ApiOperation({ summary: 'Banners to show now (home slider, promos)', description: 'Only active ones inside their date window.' })
  @ApiOkResponse({ type: [Banner] })
  active(@Query() q: BannersQueryDto) {
    return this.banners.active(q);
  }

  @Get('all')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] All banners, including inactive and expired' })
  @ApiOkResponse({ type: [Banner] })
  all() {
    return this.banners.all();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a banner' })
  @ApiOkResponse({ type: Banner })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.banners.findOne(id);
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a banner', description: 'Upload the picture first with `POST /uploads`, then put its `url` in `image`.' })
  @ApiCreatedResponse({ type: Banner })
  create(@Body() dto: CreateBannerDto) {
    return this.banners.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a banner' })
  @ApiOkResponse({ type: Banner })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBannerDto) {
    return this.banners.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a banner' })
  @ApiOkResponse({ type: MessageResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.banners.remove(id);
  }
}
