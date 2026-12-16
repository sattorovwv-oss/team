import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ErrorResponseDto } from '../../common/dto/responses.dto';
import { AddToCartDto, CartResponseDto, UpdateCartItemDto, WeighDto, WeighResponseDto } from './cart.dto';
import { CartService } from './cart.service';

@ApiTags('Cart')
@Auth()
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @ApiOperation({ summary: 'My cart with totals', description: 'Every cart endpoint returns the whole cart, so the frontend can just re-render it.' })
  @ApiOkResponse({ type: CartResponseDto })
  get(@CurrentUser() u: JwtUser) {
    return this.cart.get(u.id);
  }

  @Post('items')
  @HttpCode(200)
  @ApiOperation({ summary: 'Add a product ("Savatga", E on a shelf)', description: 'If it is already in the cart, the quantity is added on top. Weighed goods go in steps of `weightStep` (0.5 kg).' })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Not enough stock / fractional pieces' })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  add(@CurrentUser() u: JwtUser, @Body() dto: AddToCartDto) {
    return this.cart.add(u.id, dto);
  }

  @Patch('items/:productId')
  @ApiOperation({ summary: 'Set quantity of a product in the cart' })
  @ApiOkResponse({ type: CartResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@CurrentUser() u: JwtUser, @Param('productId', ParseIntPipe) productId: number, @Body() dto: UpdateCartItemDto) {
    return this.cart.update(u.id, productId, dto);
  }

  @Delete('items/:productId')
  @ApiOperation({ summary: 'Remove a product from the cart' })
  @ApiOkResponse({ type: CartResponseDto })
  remove(@CurrentUser() u: JwtUser, @Param('productId', ParseIntPipe) productId: number) {
    return this.cart.remove(u.id, productId);
  }

  @Post('weigh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Scale: weigh a product ("Tarozida tortish")',
    description: 'Returns the sticker (weight × price per kg, barcode). With `addToCart: true` the weight is added to the cart. Only for `unit: kg` products.',
  })
  @ApiOkResponse({ type: WeighResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  weigh(@CurrentUser() u: JwtUser, @Body() dto: WeighDto) {
    return this.cart.weigh(u.id, dto.productId, dto.weightKg, !!dto.addToCart);
  }

  @Delete()
  @ApiOperation({ summary: 'Empty the cart' })
  @ApiOkResponse({ type: CartResponseDto })
  clear(@CurrentUser() u: JwtUser) {
    return this.cart.clear(u.id);
  }
}
