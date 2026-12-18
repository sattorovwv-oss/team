import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsString, Length, MaxLength, ValidateNested } from 'class-validator';

export const KINDS = ['text', 'call', 'answer', 'bye'] as const;
export type Kind = (typeof KINDS)[number];

export class OutgoingDto {
  @ApiProperty({ example: '3141592653-2718281828', description: 'Id of the other person, from /presence' })
  @IsString()
  @Length(8, 40)
  to: string;

  @ApiProperty({ enum: KINDS })
  @IsIn(KINDS)
  kind: Kind;

  @ApiProperty({ example: 'Salom!', description: 'Text of the message, or call data made by the browser' })
  @IsString()
  @MaxLength(10000)
  data: string;
}

export class TalkDto {
  @ApiProperty({ example: '3141592653-2718281828', description: 'Same id as in /presence' })
  @IsString()
  @Length(8, 40)
  id: string;

  @ApiProperty({ example: '1234567890-1234567890', description: 'Secret of the browser tab. The first request binds it to the id' })
  @IsString()
  @Length(16, 80)
  key: string;

  @ApiProperty({ type: [OutgoingDto], description: 'New messages, may be empty' })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OutgoingDto)
  messages: OutgoingDto[];
}

export class IncomingDto {
  @ApiProperty() from: string;
  @ApiProperty({ enum: KINDS }) kind: Kind;
  @ApiProperty() data: string;
}

export class TalkAnswerDto {
  @ApiProperty({ type: [IncomingDto], description: 'Messages for me. Each one is given out once' })
  messages: IncomingDto[];

  @ApiProperty({ type: [String], description: 'Ids that did not get my message: the person has left or the box is full' })
  missed: string[];
}
