import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Store } from './store.entity';
import { CreateStoreDto, NearestStoresQueryDto, StoresQueryDto, UpdateStoreDto } from './stores.dto';
import { StoresService } from './stores.service';

@ApiTags('Stores')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  @ApiOperation({ summary: 'Store branches (for the map and pickup)' })
  @ApiOkResponse({ type: [Store] })
  findAll(@Query() q: StoresQueryDto) {
    return this.stores.findAll(q);
  }

  @Get('nearest')
  @ApiOperation({ summary: 'Nearest branches to a point', description: 'Sorted by distance; each item has `distanceKm`.' })
  @ApiOkResponse({ type: [Store] })
  nearest(@Query() q: NearestStoresQueryDto) {
    return this.stores.nearest(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a branch' })
  @ApiOkResponse({ type: Store })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.stores.findOne(id);
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a branch' })
  @ApiCreatedResponse({ type: Store })
  create(@Body() dto: CreateStoreDto) {
    return this.stores.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a branch' })
  @ApiOkResponse({ type: Store })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStoreDto) {
    return this.stores.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a branch' })
  @ApiOkResponse({ type: MessageResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.stores.remove(id);
  }
}
