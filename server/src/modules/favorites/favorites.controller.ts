import { Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Favorite } from './favorite.entity';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@Auth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'My favorite products' })
  @ApiOkResponse({ type: [Favorite] })
  findAll(@CurrentUser() u: JwtUser) {
    return this.favorites.findAll(u.id);
  }

  @Post(':productId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Add a product to favorites', description: 'Safe to call twice.' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  add(@CurrentUser() u: JwtUser, @Param('productId', ParseIntPipe) productId: number) {
    return this.favorites.add(u.id, productId);
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Remove a product from favorites' })
  @ApiOkResponse({ type: MessageResponseDto })
  remove(@CurrentUser() u: JwtUser, @Param('productId', ParseIntPipe) productId: number) {
    return this.favorites.remove(u.id, productId);
  }
}
