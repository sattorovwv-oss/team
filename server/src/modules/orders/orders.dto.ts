import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { DeliveryType, OrderStatus, PaymentMethod, PaymentStatus } from '../../common/enums';
import { PHONE_REGEX } from '../users/users.dto';

export class CreateOrderDto {
  @ApiProperty({ enum: [DeliveryType.DELIVERY, DeliveryType.PICKUP], example: DeliveryType.DELIVERY, description: 'For buying inside the store use /checkout (kassa)' })
  @IsIn([DeliveryType.DELIVERY, DeliveryType.PICKUP])
  deliveryType: DeliveryType;

  @ApiPropertyOptional({ example: 1, description: 'Required when deliveryType = delivery (id from /addresses)' })
  @ValidateIf((o) => o.deliveryType === DeliveryType.DELIVERY)
  @IsInt()
  addressId?: number;

  @ApiPropertyOptional({ example: 1, description: 'Required when deliveryType = pickup (id from /stores)' })
  @ValidateIf((o) => o.deliveryType === DeliveryType.PICKUP)
  @IsInt()
  storeId?: number;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CASH })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ example: 5000, description: 'Pay part of the order with bonus (1 bonus = 1 soʻm)' })
  @IsOptional() @IsInt() @Min(0)
  useBonus?: number;

  @ApiPropertyOptional({ example: '+998901234567', description: 'Defaults to the account phone' })
  @IsOptional()
  @Matches(PHONE_REGEX)
  contactPhone?: string;

  @ApiPropertyOptional({ example: 'Domofon ishlamaydi, qoʻngʻiroq qiling' })
  @IsOptional() @IsString() @MaxLength(1000)
  comment?: string;

  @ApiPropertyOptional({ example: '2026-12-16T14:00:00.000Z', description: 'Requested time; empty = as soon as possible' })
  @IsOptional() @IsDateString()
  scheduledAt?: string;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ example: 'Fikrimni oʻzgartirdim' })
  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus, example: OrderStatus.CONFIRMED })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @ApiPropertyOptional({ example: 'Mahsulot tugagan', description: 'Used when status = cancelled' })
  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class UpdatePaymentStatusDto {
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PAID })
  @IsEnum(PaymentStatus)
  paymentStatus: PaymentStatus;
}

export class OrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus }) @IsOptional() @IsEnum(OrderStatus) status?: OrderStatus;
}

export class AdminOrdersQueryDto extends OrdersQueryDto {
  @ApiPropertyOptional({ example: 3 }) @IsOptional() @Type(() => Number) @IsInt() userId?: number;
  @ApiPropertyOptional({ enum: PaymentStatus }) @IsOptional() @IsEnum(PaymentStatus) paymentStatus?: PaymentStatus;
  @ApiPropertyOptional({ enum: DeliveryType }) @IsOptional() @IsEnum(DeliveryType) deliveryType?: DeliveryType;
  @ApiPropertyOptional({ example: 'K-2026', description: 'Search by order number or contact phone' })
  @IsOptional() @IsString() @Transform(({ value }) => String(value).trim())
  search?: string;
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Created from (inclusive)' }) @IsOptional() @IsDateString() from?: string;
  @ApiPropertyOptional({ example: '2026-12-31', description: 'Created until (inclusive)' }) @IsOptional() @IsDateString() to?: string;
}

export class TopProductDto {
  @ApiProperty({ example: 1 }) productId: number;
  @ApiProperty({ example: { uz: 'Sut 3,2%' } }) name: Record<string, string>;
  @ApiProperty({ example: 57 }) quantity: number;
  @ApiProperty({ example: 849300 }) revenue: number;
}

export class OrderStatsDto {
  @ApiProperty({ example: 120 }) totalOrders: number;
  @ApiProperty({ example: 8 }) newOrders: number;
  @ApiProperty({ example: 15340000, description: 'Sum of completed orders, soʻm' }) revenue: number;
  @ApiProperty({ example: 127833, description: 'Average completed order, soʻm' }) averageOrder: number;
  @ApiProperty({ example: 340 }) totalCustomers: number;
  @ApiProperty({ example: { new: 8, completed: 100, cancelled: 4 } }) byStatus: Record<string, number>;
  @ApiProperty({ type: [TopProductDto] }) topProducts: TopProductDto[];
}

export class DailySalesDto {
  @ApiProperty({ example: '2026-12-16' }) date: string;
  @ApiProperty({ example: 137 }) orders: number;
  @ApiProperty({ example: 98, description: 'Paid at the 3D checkout' }) inStore: number;
  @ApiProperty({ example: 4812300, description: 'Completed orders, soʻm' }) revenue: number;
}
