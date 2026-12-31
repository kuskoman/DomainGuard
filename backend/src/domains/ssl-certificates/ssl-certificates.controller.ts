import { UseGuards, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags, ApiHeader, ApiOkResponse } from '@nestjs/swagger';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { SslCertificatesService } from './ssl-certificates.service';
import { UserId } from '@src/auth/decorators/userId.decorator';
import { SslCertificateDto } from './dto/ssl-certificate.dto';

@ApiTags('certificates')
@UseGuards(LoggedGuard)
@ApiHeader({ name: 'Authorization', description: 'JWT received from login endpoint', example: 'Bearer <Token>' })
@Controller('certificates')
export class SslCertificatesController {
  constructor(private readonly sslCertificatesService: SslCertificatesService) {}

  @Get(':id')
  @ApiOkResponse({ type: SslCertificateDto })
  public async findOne(@UserId() userId: string, @Param('id') id: string) {
    const certificate = await this.sslCertificatesService.findOneWithUser(id, userId);
    return new SslCertificateDto(certificate);
  }

  @Post(':id/refresh')
  public async refresh(@UserId() userId: string, @Param('id') id: string) {
    await this.sslCertificatesService.queueCertificateRefreshWithUser(id, userId);

    return { message: 'Certificate refresh queued' };
  }
}
