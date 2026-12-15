import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, Max } from 'class-validator';
import { CartItem } from './cart-item.entity';

export class AddToCartDto {
  @ApiProperty({ example: 1 }) @IsInt() productId: number;
  @ApiProperty({ example: 2, description: 'Whole number for pieces; decimals allowed for kg/l (step 0.1)' })
  @IsNumber({ maxDecimalPlaces: 3 }) @IsPositive() @Max(999)
  quantity: number;
}

export class UpdateCartItemDto {
  @ApiProperty({ example: 3, description: 'New quantity (not added — replaces)' })
  @IsNumber({ maxDecimalPlaces: 3 }) @IsPositive() @Max(999)
  quantity: number;
}

export class CartLineDto extends CartItem {
  @ApiProperty({ example: 29800, description: 'price × quantity, soʻm' }) lineTotal: number;
  @ApiProperty({ example: true, description: 'false when stock is lower than quantity or product is hidden' }) available: boolean;
}

export class CartSummaryDto {
  @ApiProperty({ example: 3, description: 'Number of different products' }) positions: number;
  @ApiProperty({ example: 41800, description: 'Sum of current prices' }) subtotal: number;
  @ApiProperty({ example: 6000, description: 'How much the customer saves thanks to discounts' }) savings: number;
  @ApiProperty({ example: 15000, description: 'Delivery fee (0 when subtotal ≥ free-delivery threshold)' }) deliveryFee: number;
  @ApiProperty({ example: 200000 }) freeDeliveryFrom: number;
  @ApiProperty({ example: 56800, description: 'subtotal + deliveryFee' }) total: number;
}

export class CartResponseDto {
  @ApiProperty({ type: [CartLineDto] }) items: CartLineDto[];
  @ApiProperty({ type: CartSummaryDto }) summary: CartSummaryDto;
}
