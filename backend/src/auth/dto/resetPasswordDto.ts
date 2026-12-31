import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsNewPassword } from '@src/users/decorators/isNewPassword.decorator';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ description: 'Token from the email' })
  readonly token!: string;

  @IsNewPassword()
  @ApiProperty({ example: 'newTestPassword' })
  readonly password!: string;
}
