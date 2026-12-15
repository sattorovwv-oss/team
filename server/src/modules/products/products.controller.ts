import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Role } from '../../common/enums';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { Product } from './product.entity';
import { CreateProductDto, ProductsQueryDto, UpdateProductDto, UpdateStockDto } from './products.dto';
import { ProductsService } from './products.service';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @UseGuards(OptionalJwtGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({
    summary: 'Catalog: list, search, filter and sort products',
    description:
      'Public. With a token, each product also has `isFavorite`.\n\n' +
      'Examples:\n- `?search=sut` — search\n- `?categorySlug=sut-mahsulotlari&sortBy=price&order=ASC`\n' +
      '- `?onSale=true&sortBy=discount` — biggest discounts first\n- `?unit=kg` — weighed goods',
  })
  @ApiPaginatedResponse(Product)
  findAll(@Query() q: ProductsQueryDto, @Req() req: any) {
    return this.products.findAll(q, req.user?.id, req.user?.role === Role.ADMIN);
  }

  @Get(':idOrSlug')
  @UseGuards(OptionalJwtGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Product details by id or slug' })
  @ApiParam({ name: 'idOrSlug', example: 'sut-3-2-1l' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('idOrSlug') idOrSlug: string, @Req() req: any) {
    return this.products.findOne(idOrSlug, req.user?.id);
  }

  @Get(':id/similar')
  @ApiOperation({ summary: 'Similar products (same category, best rated)' })
  @ApiQuery({ name: 'limit', required: false, example: 8 })
  @ApiOkResponse({ type: [Product] })
  similar(@Param('id', ParseIntPipe) id: number, @Query('limit') limit?: string) {
    return this.products.similar(id, Math.min(Number(limit) || 8, 30));
  }

  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a product' })
  @ApiCreatedResponse({ type: Product })
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Patch(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a product', description: 'Send only the fields to change. To start a discount set `oldPrice` higher than `price`; to end it send `oldPrice: null`.' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Patch(':id/stock')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Set stock amount' })
  @ApiOkResponse({ type: Product })
  updateStock(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStockDto) {
    return this.products.update(id, dto);
  }

  @Delete(':id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a product', description: 'Tip: to just hide it, PATCH `isActive: false` instead.' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.products.remove(id);
  }
}
