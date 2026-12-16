import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
import { PaymentMethod } from '../../common/enums';
import { CheckoutLineDto, CheckoutSession } from './checkout-session.entity';

export class StartCheckoutDto {
  @ApiPropertyOptional({ example: 1, description: 'Branch where the customer pays (optional)' })
  @IsOptional() @IsInt()
  storeId?: number;
}

export class ScanDto {
  @ApiPropertyOptional({ example: 12, description: 'Scan this product; empty = the next unscanned line' })
  @IsOptional() @IsInt()
  productId?: number;
}

export class PayDto {
  @ApiProperty({ enum: [PaymentMethod.CARD, PaymentMethod.CASH, PaymentMethod.APP], example: PaymentMethod.CARD, description: '"Qanday toʻlaysiz?": Karta, Naqd pul, Ilova' })
  @IsIn([PaymentMethod.CARD, PaymentMethod.CASH, PaymentMethod.APP])
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({ example: 5000, description: 'Pay part with bonus' })
  @IsOptional() @IsInt() @Min(0)
  useBonus?: number;
}

export class ScanResponseDto {
  @ApiProperty({ type: CheckoutLineDto, description: 'The line that just beeped' }) scanned: CheckoutLineDto;
  @ApiProperty({ type: CheckoutSession }) session: CheckoutSession;
  @ApiProperty({ example: false, description: 'true when every line is scanned — show "Qanday toʻlaysiz?"' }) readyToPay: boolean;
}

export class ReceiptLineDto {
  @ApiProperty({ type: LocalizedTextDto }) name: LocalizedTextDto;
  @ApiProperty({ example: 5 }) quantity: number;
  @ApiProperty({ example: 'piece' }) unit: string;
  @ApiProperty({ example: 10990 }) price: number;
  @ApiProperty({ example: 54950 }) total: number;
}

export class ReceiptDto {
  @ApiProperty({ example: 'K-20261216-000012' }) number: string;
  @ApiProperty({ example: 12 }) orderId: number;
  @ApiProperty({ type: [ReceiptLineDto] }) items: ReceiptLineDto[];
  @ApiProperty({ example: 322905 }) subtotal: number;
  @ApiProperty({ example: 21700 }) savings: number;
  @ApiProperty({ example: 0 }) bonusUsed: number;
  @ApiProperty({ example: 301205, description: 'Paid' }) total: number;
  @ApiProperty({ enum: [PaymentMethod.CARD, PaymentMethod.CASH, PaymentMethod.APP] }) paymentMethod: PaymentMethod;
  @ApiProperty({ example: 3012 }) bonusEarned: number;
  @ApiProperty({ example: 13012 }) bonusBalance: number;
  @ApiProperty({ example: '2026-12-16T10:05:00.000Z' }) paidAt: Date;
  @ApiProperty({ example: true }) demo: boolean;
  @ApiProperty({ example: 'Demo: pul yechilmaydi' }) note: string;
}
