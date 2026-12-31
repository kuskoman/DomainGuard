import { ApiProperty } from '@nestjs/swagger';
import { IsFQDN } from 'class-validator';

export class CreateDomainDto {
  @IsFQDN()
  @ApiProperty({
    description: 'Full domain name',
    example: 'www.google.com',
  })
  readonly name!: string;
}
