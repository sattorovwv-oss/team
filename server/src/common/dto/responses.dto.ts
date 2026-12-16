import { ApiProperty } from '@nestjs/swagger';

export class MessageResponseDto {
  @ApiProperty({ example: 'Deleted successfully' })
  message: string;
}

export class ErrorResponseDto {
  @ApiProperty({ example: 400 }) statusCode: number;
  @ApiProperty({ example: 'Bad Request' }) error: string;
  @ApiProperty({
    example: ['phone must match /^\\+?\\d{9,15}$/ regular expression'],
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];
  @ApiProperty({ example: '/api/auth/login' }) path: string;
  @ApiProperty({ example: '2026-12-15T10:00:00.000Z' }) timestamp: string;
}
