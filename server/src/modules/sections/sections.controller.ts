import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Section } from './section.entity';
import { CreateSectionDto, ProductLocationDto, StoreMapDto, UpdateSectionDto } from './sections.dto';
import { SectionsService } from './sections.service';

@ApiTags('Store map')
@Controller()
export class SectionsController {
  constructor(private readonly sections: SectionsService) {}

  @Get('sections')
  @ApiOperation({ summary: 'Store plan for the mini-map (M)', description: 'All zones with rectangles in metres, colours and product counts; includes checkout counters and scales.' })
  @ApiOkResponse({ type: StoreMapDto })
  map() {
    return this.sections.map();
  }

  @Get('sections/:idOrSlug')
  @ApiOperation({ summary: 'One zone by id or slug', description: 'Products of a zone: `GET /products?sectionId=`' })
  @ApiParam({ name: 'idOrSlug', example: 'mevalar' })
  @ApiOkResponse({ type: Section })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.sections.findOne(idOrSlug);
  }

  @Get('products/:id/location')
  @ApiOperation({ summary: 'Where is the product? ("Qayerda?", "Yoʻlni koʻrsatish")', description: 'Zone, shelf, the point to walk to and the nearest checkout.' })
  @ApiOkResponse({ type: ProductLocationDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  locate(@Param('id', ParseIntPipe) id: number) {
    return this.sections.locate(id);
  }

  @Post('sections')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Create a zone' })
  @ApiCreatedResponse({ type: Section })
  create(@Body() dto: CreateSectionDto) {
    return this.sections.create(dto);
  }

  @Patch('sections/:id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Update a zone' })
  @ApiOkResponse({ type: Section })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSectionDto) {
    return this.sections.update(id, dto);
  }

  @Delete('sections/:id')
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Delete a zone', description: 'Products in it keep no zone.' })
  @ApiOkResponse({ type: MessageResponseDto })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.sections.remove(id);
  }
}
