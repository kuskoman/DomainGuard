import { Body, Controller, Logger, Post, Get, Delete, UseGuards, NotFoundException, Param } from '@nestjs/common';
import { CreateDomainDto } from './dto/createDomainDto';
import { DomainsService } from './domains.service';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { UserId } from '@src/auth/decorators/userId.decorator';
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Domain } from '@prisma/client';
import { GetDomainDto } from './dto/getDomainDto';
import { CreateHostnameDto } from './ssl-certificates/dto/createHostnameDto';
import { SslCertificateDto } from './ssl-certificates/dto/ssl-certificate.dto';

@ApiTags('domains')
@UseGuards(LoggedGuard)
@ApiHeader({ name: 'Authorization', description: 'JWT received from login endpoint', example: 'Bearer <Token>' })
@Controller('domains')
export class DomainsController {
  private readonly logger = new Logger(DomainsController.name);

  constructor(private readonly domainsService: DomainsService) {}

  @Post()
  @ApiCreatedResponse({ type: GetDomainDto })
  async create(@Body() { name }: CreateDomainDto, @UserId() userId: string) {
    this.logger.log(`Creating domain ${name}`);
    return this.withVerificationStatus(await this.domainsService.create(name, userId));
  }

  @Get()
  @ApiOkResponse({ type: [GetDomainDto] })
  async findAll(@UserId() userId: string) {
    this.logger.log(`Getting all domains for user ${userId}`);
    const domains = await this.domainsService.findAllWithUser(userId);
    return domains.map((domain) => this.withVerificationStatus(domain));
  }

  @Get(':id')
  @ApiOkResponse({ type: GetDomainDto })
  async findOne(@UserId() userId: string, @Param() { id }: { id: string }) {
    this.logger.log(`Getting domain ${id} for user ${userId}`);

    const domain = await this.domainsService.findOneWithUser(id, userId);
    if (!domain || domain.userId !== userId) {
      throw new NotFoundException(`Domain ${id} not found`);
    }

    const sslCertificates = domain.sslCertificates || [];
    const domainWithCertificates = {
      ...this.withVerificationStatus(domain),
      sslCertificates: sslCertificates.map((cert) => new SslCertificateDto(cert)),
    };

    return domainWithCertificates;
  }

  @Delete(':id')
  @ApiOkResponse({ type: GetDomainDto })
  async remove(@UserId() userId: string, @Param() { id }: { id: string }) {
    this.logger.log(`Removing domain ${id} for user ${userId}`);
    return await this.domainsService.removeWithUser(id, userId);
  }

  @Post(':id/refresh')
  async refreshDomainExpirations(@UserId() userId: string, @Param() { id }: { id: string }) {
    this.logger.log(`Refreshing domain ${id} for user ${userId}`);

    return this.domainsService.updateDomainExpirationDateWithUser(id, userId);
  }

  @Post(':id/verify')
  @ApiCreatedResponse({ type: GetDomainDto, description: 'Checks DNS record that proves ownership of the domain' })
  async verify(@UserId() userId: string, @Param('id') id: string) {
    return this.withVerificationStatus(await this.domainsService.verifyWithUser(id, userId));
  }

  @Post(':id/certificates')
  @ApiCreatedResponse({ type: SslCertificateDto, description: 'Adds a subdomain that was not found automatically' })
  async addHostname(@UserId() userId: string, @Param('id') id: string, @Body() { hostname }: CreateHostnameDto) {
    return new SslCertificateDto(await this.domainsService.addHostnameWithUser(id, userId, hostname));
  }

  private withVerificationStatus<T extends Domain>(domain: T) {
    return { ...domain, isVerificationPending: this.domainsService.isVerificationPending(domain) };
  }
}
