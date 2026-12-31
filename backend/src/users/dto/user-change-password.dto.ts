import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

const MIN_PASSWORD_LENGTH = 6;

export class UserChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'testPassword' })
  currentPassword!: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @ApiProperty({ example: 'newTestPassword' })
  newPassword!: string;
}
