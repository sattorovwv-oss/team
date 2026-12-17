import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Length } from 'class-validator';

export class PresenceDto {
  @ApiProperty({ example: '3141592653-2718281828', description: 'Random id of the browser tab' })
  @IsString()
  @Length(8, 40)
  id: string;

  @ApiProperty({ example: 12.4, description: 'Meters on the floor plan, same as in /sections' })
  @IsNumber()
  x: number;

  @ApiProperty({ example: 20.1 })
  @IsNumber()
  y: number;

  @ApiProperty({ example: 1.57, description: 'Where the person looks, radians' })
  @IsNumber()
  angle: number;
}
