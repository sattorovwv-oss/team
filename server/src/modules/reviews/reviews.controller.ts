import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ApiPaginatedResponse } from '../../common/dto/paginated.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Review } from './review.entity';
import { CreateReviewDto } from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('products/:productId/reviews')
  @ApiOperation({ summary: 'Reviews of a product', description: 'Newest first.' })
  @ApiPaginatedResponse(Review)
  list(@Param('productId', ParseIntPipe) productId: number, @Query() q: PaginationQueryDto) {
    return this.reviews.list(productId, q);
  }

  @Post('products/:productId/reviews')
  @Auth()
  @ApiOperation({ summary: 'Rate / review a product', description: 'One review per user per product — posting again replaces your old one. Product `rating` and `reviewCount` update automatically.' })
  @ApiCreatedResponse({ type: Review })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  create(@CurrentUser() u: JwtUser, @Param('productId', ParseIntPipe) productId: number, @Body() dto: CreateReviewDto) {
    return this.reviews.upsert(u.id, productId, dto);
  }

  @Delete('reviews/:id')
  @Auth()
  @ApiOperation({ summary: 'Delete a review', description: 'Owner or admin.' })
  @ApiOkResponse({ type: MessageResponseDto })
  remove(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.reviews.remove(u, id);
  }
}
