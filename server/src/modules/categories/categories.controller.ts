import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { CategoriesQueryDto, CreateCategoryDto, UpdateCategoryDto } from './categories.dto';
import { CategoriesService } from './categories.service';
import { Category } from './category.entity';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List categories', description: 'Flat list by default; `?tree=true` returns parents with nested `children`. Each item has `productCount`.' })
  @ApiOkResponse({ type: [Category] })
  findAll(@Query() q: CategoriesQueryDto) {
    return this.categories.findAll(q);
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get a category by id or slug', description: 'Includes `parent` and direct `children`.' })
  @ApiParam({ name: 'idOrSlug', example: 'sut-mahsulotlari' })
  @ApiOkResponse({ type: Category })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.categories.findOne(idOrSlug);
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a category' })
  @ApiCreatedResponse({ type: Category })
  create(@Body() dto: CreateCategoryDto) {
    return this.categories.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a category' })
  @ApiOkResponse({ type: Category })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) {
    return this.categories.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a category', description: 'Sub-categories become top level; products keep no category.' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categories.remove(id);
  }
}
