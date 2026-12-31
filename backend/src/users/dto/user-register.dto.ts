import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';
import { IsNewPassword } from '../decorators/isNewPassword.decorator';

export class UserRegisterDto {
  @ApiProperty({
    description: 'User email',
    type: String,
    required: true,
    example: 'test@example.com',
  })
  @IsEmail()
  email!: string;

  @IsNewPassword()
  @ApiProperty({
    description: 'User password',
    type: String,
    required: true,
    example: 'testPassword',
  })
  password!: string;
}
