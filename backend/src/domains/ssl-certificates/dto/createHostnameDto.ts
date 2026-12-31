import { ApiProperty } from '@nestjs/swagger';
import { IsFQDN } from 'class-validator';

export class CreateHostnameDto {
  @IsFQDN()
  @ApiProperty({ description: 'Subdomain of the domain', example: 'api.example.com' })
  readonly hostname!: string;
}
