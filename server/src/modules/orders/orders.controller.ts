import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AdminOnly, Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { ErrorResponseDto } from '../../common/dto/responses.dto';
import { Order } from './order.entity';
import {
  AdminOrdersQueryDto, CancelOrderDto, CreateOrderDto, OrderStatsDto, DailySalesDto, OrdersQueryDto, UpdateOrderStatusDto, UpdatePaymentStatusDto,
} from './orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @Auth()
  @ApiOperation({
    summary: 'Checkout: create an order from my cart',
    description:
      '1. Add products with `POST /cart/items`\n2. For delivery add an address with `POST /addresses` (or pick a branch from `GET /stores` for pickup)\n3. Call this.\n\n' +
      'Stock is reserved and the cart is emptied. Delivery is free from 200 000 soʻm, otherwise 15 000 soʻm.',
  })
  @ApiCreatedResponse({ type: Order })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Cart empty, not enough stock, missing addressId/storeId' })
  @ApiNotFoundResponse({ type: ErrorResponseDto, description: 'Address or store not found' })
  create(@CurrentUser() u: JwtUser, @Body() dto: CreateOrderDto) {
    return this.orders.create(u.id, dto);
  }

  @Get('my')
  @Auth()
  @ApiOperation({ summary: 'My orders (history)', description: 'Newest first, with items.' })
  @ApiPaginatedResponse(Order)
  my(@CurrentUser() u: JwtUser, @Query() q: OrdersQueryDto) {
    return this.orders.findMine(u.id, q);
  }

  @Get('stats')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Dashboard numbers', description: 'Orders by status, revenue, average check, customers, top-10 products.' })
  @ApiOkResponse({ type: OrderStatsDto })
  stats() {
    return this.orders.stats();
  }

  @Get('stats/daily')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Sales per day for the chart', description: 'Tashkent time. Revenue counts completed orders; `orders` counts everything not cancelled; `inStore` = paid at the 3D checkout.' })
  @ApiQuery({ name: 'days', required: false, example: 14, description: '1–90, default 14' })
  @ApiOkResponse({ type: [DailySalesDto] })
  daily(@Query('days') days?: string) {
    return this.orders.daily(Math.min(Math.max(Number(days) || 14, 1), 90));
  }

  @Get()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] All orders', description: 'Filter by status, payment, delivery type, user, date range; search by number/phone.' })
  @ApiPaginatedResponse(Order)
  findAll(@Query() q: AdminOrdersQueryDto) {
    return this.orders.findAll(q);
  }

  @Get(':id')
  @Auth()
  @ApiOperation({ summary: 'Order details', description: 'Customers see only their own orders; admins see any.' })
  @ApiOkResponse({ type: Order })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.findOne(id, u);
  }

  @Post(':id/cancel')
  @Auth()
  @ApiOperation({ summary: 'Cancel my order', description: 'Allowed while status is `new` or `confirmed`. Stock goes back.' })
  @ApiCreatedResponse({ type: Order })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  cancel(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelOrderDto) {
    return this.orders.cancelMine(u.id, id, dto.reason);
  }

  @Patch(':id/status')
  @AdminOnly()
  @ApiOperation({
    summary: '[Admin] Move an order to the next status',
    description:
      'Allowed flow:\n\n`new → confirmed → assembling → delivering | ready_for_pickup → completed`\n\n' +
      'Any status before `completed` may go to `cancelled` (stock is returned, a paid order becomes `refunded`). ' +
      'A completed cash order is marked `paid`.',
  })
  @ApiOkResponse({ type: Order })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Transition not allowed' })
  setStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.orders.setStatus(id, dto);
  }

  @Patch(':id/payment')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Set payment status', description: 'For example after a Click/Payme payment is confirmed.' })
  @ApiOkResponse({ type: Order })
  setPayment(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePaymentStatusDto) {
    return this.orders.setPaymentStatus(id, dto.paymentStatus);
  }
}
