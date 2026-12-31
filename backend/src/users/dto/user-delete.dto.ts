import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UserDeleteDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ description: 'Current password, required to confirm the operation', example: 'testPassword' })
  password!: string;
}
