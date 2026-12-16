import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ErrorResponseDto } from '../../common/dto/responses.dto';
import { CheckoutSession } from './checkout-session.entity';
import { PayDto, ReceiptDto, ScanDto, ScanResponseDto, StartCheckoutDto } from './checkout.dto';
import { CheckoutService } from './checkout.service';

@ApiTags('Checkout (kassa)')
@Auth()
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post()
  @ApiOperation({
    summary: '1. Start paying at the counter ("Kassada toʻlash", E)',
    description:
      'Freezes the cart into a checkout session. Flow:\n\n' +
      '1. `POST /checkout` → session with `positions` lines, `scannedCount: 0`\n' +
      '2. `POST /checkout/{id}/scan` once per item (animate the belt; "Jami" = `runningTotal`, counter = `scannedCount/positions`)\n' +
      '3. When `readyToPay` → `POST /checkout/{id}/pay` with Karta / Naqd pul / Ilova → receipt\n\n' +
      'Starting again cancels the previous open session.',
  })
  @ApiCreatedResponse({ type: CheckoutSession })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Cart is empty' })
  start(@CurrentUser() u: JwtUser, @Body() dto: StartCheckoutDto) {
    return this.checkout.start(u.id, dto.storeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Checkout session state' })
  @ApiOkResponse({ type: CheckoutSession })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  get(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.checkout.get(u.id, id);
  }

  @Post(':id/scan')
  @HttpCode(200)
  @ApiOperation({ summary: '2. Scan one item ("Mahsulotlar skanerlanmoqda")', description: 'Without `productId` the next unscanned line is scanned.' })
  @ApiOkResponse({ type: ScanResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  scan(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ScanDto) {
    return this.checkout.scan(u.id, id, dto.productId);
  }

  @Post(':id/scan-all')
  @HttpCode(200)
  @ApiOperation({ summary: 'Scan everything at once (skip the animation)' })
  @ApiOkResponse({ type: CheckoutSession })
  scanAll(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.checkout.scanAll(u.id, id);
  }

  @Post(':id/pay')
  @HttpCode(200)
  @ApiOperation({
    summary: '3. Pay ("Qanday toʻlaysiz?") → receipt',
    description: 'Takes stock, creates a completed `in_store` order, credits 1% bonus, empties the cart. Demo: no money is charged.',
  })
  @ApiOkResponse({ type: ReceiptDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Not all scanned, not enough stock or bonus' })
  pay(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PayDto) {
    return this.checkout.pay(u.id, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Leave the counter without paying', description: 'The cart stays as it was.' })
  @ApiOkResponse({ type: CheckoutSession })
  cancel(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.checkout.cancel(u.id, id);
  }
}
