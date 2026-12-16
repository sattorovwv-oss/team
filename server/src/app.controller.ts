import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';

class HealthDto {
  @ApiProperty({ example: 'ok' }) status: string;
  @ApiProperty({ example: 'up' }) database: string;
  @ApiProperty({ example: 123.4, description: 'Seconds since start' }) uptime: number;
  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' }) time: string;
}

@ApiTags('Health')
@Controller('health')
export class AppController {
  constructor(private readonly db: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Is the API and database alive?' })
  @ApiOkResponse({ type: HealthDto })
  async health(): Promise<HealthDto> {
    const database = await this.db.query('SELECT 1').then(() => 'up', () => 'down');
    return { status: 'ok', database, uptime: Math.round(process.uptime() * 10) / 10, time: new Date().toISOString() };
  }
}
