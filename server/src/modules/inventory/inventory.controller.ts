import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly, CurrentUser, JwtUser } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { ErrorResponseDto } from '../../common/dto/responses.dto';
import { AdjustStockDto, InventorySummaryDto, LowStockItemDto, LowStockQueryDto, MovementsQueryDto, RestockDto, RestockResultDto } from './inventory.dto';
import { InventoryService } from './inventory.service';
import { StockMovement } from './stock-movement.entity';

@ApiTags('Inventory')
@AdminOnly()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('summary')
  @ApiOperation({ summary: '[Admin] Shelf health for the map', description: 'Totals plus, per store section, how many products are low (stock ≤ minStock) or empty. Colour the map stations from this.' })
  @ApiOkResponse({ type: InventorySummaryDto })
  summary() {
    return this.inventory.summary();
  }

  @Get('low-stock')
  @ApiOperation({ summary: '[Admin] Restock queue', description: 'Products at or below `minStock`, emptiest first, with section and shelf so the worker knows where to go.' })
  @ApiPaginatedResponse(LowStockItemDto)
  lowStock(@Query() q: LowStockQueryDto) {
    return this.inventory.lowStock(q);
  }

  @Post('restock')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Put goods from the box on the shelves', description: 'Adds to stock and records who did it. All lines succeed or none.' })
  @ApiOkResponse({ type: RestockResultDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Wrong quantity step or repeated product' })
  restock(@CurrentUser() u: JwtUser, @Body() dto: RestockDto) {
    return this.inventory.restock(u.id, dto);
  }

  @Post('adjust')
  @ApiOperation({ summary: '[Admin] Correct a count or write off goods' })
  @ApiCreatedResponse({ type: StockMovement })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  adjust(@CurrentUser() u: JwtUser, @Body() dto: AdjustStockDto) {
    return this.inventory.adjust(u.id, dto);
  }

  @Get('movements')
  @ApiOperation({ summary: '[Admin] Stock history', description: 'Who put or removed what, newest first.' })
  @ApiPaginatedResponse(StockMovement)
  movements(@Query() q: MovementsQueryDto) {
    return this.inventory.history(q);
  }
}
