import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { User } from '../users/user.entity';
import { PHONE_REGEX } from '../users/users.dto';

export class LoginDto {
  @ApiProperty({ example: '+998900000000' })
  @Matches(PHONE_REGEX, { message: 'phone must be 9–15 digits, optionally starting with +' })
  phone: string;

  @ApiProperty({ example: 'admin123' })
  @IsString()
  password: string;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', description: 'Send as: Authorization: Bearer <token>' })
  accessToken: string;

  @ApiProperty({ example: '7d' })
  expiresIn: string;

  @ApiProperty({ type: User })
  user: User;
}
