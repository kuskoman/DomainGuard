import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsNewPassword } from '../decorators/isNewPassword.decorator';

export class UserChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'testPassword' })
  currentPassword!: string;

  @IsNewPassword()
  @ApiProperty({ example: 'newTestPassword' })
  newPassword!: string;
}
