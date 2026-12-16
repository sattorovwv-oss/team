import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentUser, JwtUser } from '../../common/decorators';
import { ErrorResponseDto, MessageResponseDto } from '../../common/dto/responses.dto';
import { Address } from './address.entity';
import { CreateAddressDto, UpdateAddressDto } from './addresses.dto';
import { AddressesService } from './addresses.service';

@ApiTags('Addresses')
@Auth()
@Controller('addresses')
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  @ApiOperation({ summary: 'My delivery addresses', description: 'Default address comes first.' })
  @ApiOkResponse({ type: [Address] })
  findAll(@CurrentUser() u: JwtUser) {
    return this.addresses.findAll(u.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one of my addresses' })
  @ApiOkResponse({ type: Address })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  findOne(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.addresses.findOne(u.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Add an address', description: 'The first address becomes the default automatically.' })
  @ApiCreatedResponse({ type: Address })
  create(@CurrentUser() u: JwtUser, @Body() dto: CreateAddressDto) {
    return this.addresses.create(u.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an address' })
  @ApiOkResponse({ type: Address })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  update(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAddressDto) {
    return this.addresses.update(u.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an address' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  remove(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.addresses.remove(u.id, id);
  }
}
