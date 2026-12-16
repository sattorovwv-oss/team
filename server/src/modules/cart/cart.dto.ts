import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsPositive, Max } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto';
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
  @ApiProperty({ example: 2000, description: 'Saved on this line (old price + free 1+1 units)' }) savings: number;
  @ApiProperty({ example: 1, description: 'Pieces free thanks to a 1+1 promo' }) freeUnits: number;
  @ApiProperty({ example: true, description: 'false when stock is lower than quantity or product is hidden' }) available: boolean;
}

export class CartSummaryDto {
  @ApiProperty({ example: 3, description: 'Number of different products' }) positions: number;
  @ApiProperty({ example: 29, description: '"29 ta mahsulot": pieces + one per weighed line (cart badge)' }) units: number;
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

export class WeighDto {
  @ApiProperty({ example: 2 }) @IsInt() productId: number;
  @ApiProperty({ example: 1.25, description: 'Weight on the scale, kg' }) @IsNumber({ maxDecimalPlaces: 3 }) @IsPositive() @Max(50) weightKg: number;
  @ApiProperty({ example: true, required: false, default: false, description: 'Also put the weighed amount in the cart' })
  @IsOptional() @IsBoolean() addToCart?: boolean;
}

export class ScaleLabelDto {
  @ApiProperty({ example: 2 }) productId: number;
  @ApiProperty({ type: LocalizedTextDto }) name: LocalizedTextDto;
  @ApiProperty({ example: 1.25 }) weightKg: number;
  @ApiProperty({ example: 16990 }) pricePerKg: number;
  @ApiProperty({ example: 21238 }) total: number;
  @ApiProperty({ example: 0 }) savings: number;
  @ApiProperty({ example: '210000201250', description: 'Barcode printed on the sticker' }) code: string;
}

export class WeighResponseDto {
  @ApiProperty({ type: ScaleLabelDto }) label: ScaleLabelDto;
  @ApiProperty({ type: CartResponseDto, nullable: true, description: 'Updated cart when addToCart = true' }) cart: CartResponseDto | null;
}
