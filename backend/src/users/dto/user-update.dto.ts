import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

const MAX_NAME_LENGTH = 100;

export class UserUpdateDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_NAME_LENGTH)
  @ApiProperty({ required: false, nullable: true, type: String, example: 'Jan' })
  firstName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_NAME_LENGTH)
  @ApiProperty({ required: false, nullable: true, type: String, example: 'Kowalski' })
  lastName?: string | null;

  @IsOptional()
  @IsBoolean()
  @ApiProperty({ required: false, description: 'Send notifications also in emails' })
  emailNotifications?: boolean;
}
