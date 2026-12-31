import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateRoleDto {
  @IsEnum(UserRole)
  @ApiProperty({ enum: UserRole })
  role!: UserRole;
}
