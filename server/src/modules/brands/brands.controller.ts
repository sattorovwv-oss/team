import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiConflictResponse, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Brand } from './brand.entity';
import { BrandsQueryDto, CreateBrandDto, UpdateBrandDto } from './brands.dto';
import { BrandsService } from './brands.service';

@ApiTags('Brands')
@Controller('brands')
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @ApiOperation({ summary: 'List brands' })
  @ApiPaginatedResponse(Brand)
  findAll(@Query() q: BrandsQueryDto) {
    return this.brands.findAll(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a brand' })
  @ApiOkResponse({ type: Brand })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.brands.findOne(id);
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a brand' })
  @ApiCreatedResponse({ type: Brand })
  @ApiConflictResponse({ type: ErrorResponseDto, description: 'Name or slug already exists' })
  create(@Body() dto: CreateBrandDto) {
    return this.brands.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a brand' })
  @ApiOkResponse({ type: Brand })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBrandDto) {
    return this.brands.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a brand' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.brands.remove(id);
  }
}
