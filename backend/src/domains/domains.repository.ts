import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { DbService } from '@src/lib/db/db.service';
import {
  CreateDomainInput,
  FindDomainsByUserInput,
  FindDomainInput,
  RemoveDomainInput,
  UpdateExpirationDateInput,
} from './domains.interfaces';

@Injectable()
export class DomainsRepository {
  constructor(private readonly db: DbService) {}

  public async create(input: CreateDomainInput) {
    const { name, userId } = input;

    const existingDomain = await this.db.domain.findFirst({
      where: { name, userId },
    });

    if (existingDomain) {
      throw new UnprocessableEntityException(`Domain with name ${name} already exists`);
    }

    return this.db.domain.create({
      data: {
        name,
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });
  }

  public async findAllWithUser(input: FindDomainsByUserInput) {
    const { userId } = input;

    if (!userId) {
      return await this.db.domain.findMany();
    }

    return await this.db.domain.findMany({
      where: {
        user: { id: userId },
      },
      // there can be hundreds of certificates, so only data needed for statistics is returned
      include: {
        sslCertificates: { select: { hostname: true, expirationDate: true, lastCheckedAt: true } },
      },
    });
  }

  public async findOneWithUser(input: FindDomainInput) {
    const { id, userId } = input;

    if (!userId) {
      return await this.db.domain.findFirst({
        where: { id },
      });
    }

    return await this.db.domain.findFirst({
      where: {
        id,
        user: { id: userId },
      },
    });
  }

  public async findOneWithUserWithCertificates(input: FindDomainInput) {
    const { id, userId } = input;

    return await this.db.domain.findFirst({
      where: {
        id,
        user: { id: userId },
      },
      include: {
        sslCertificates: true,
      },
    });
  }

  public async removeWithUser(input: RemoveDomainInput) {
    const { id, userId } = input;

    if (!userId) {
      return await this.db.domain.delete({
        where: { id },
      });
    }

    return await this.db.domain.delete({
      where: {
        id,
        user: { id: userId },
      },
    });
  }

  public async findAll() {
    return await this.db.domain.findMany();
  }

  public async findOne(input: FindDomainInput) {
    const { id } = input;

    return await this.db.domain.findUnique({
      where: { id },
    });
  }

  public async remove(input: RemoveDomainInput) {
    const { id } = input;

    return await this.db.domain.delete({
      where: { id },
    });
  }

  public async updateExpirationMetadata(input: UpdateExpirationDateInput) {
    const { id, expirationDate, renewalDate } = input;

    return await this.db.domain.update({
      where: { id },
      data: { expirationDate, renewalDate, lastCheckedAt: new Date() },
    });
  }

  public async markAsVerified(id: string) {
    return await this.db.domain.update({
      where: { id },
      data: { verifiedAt: new Date() },
    });
  }

  public async updateLastNotifiedAt(id: string, lastNotifiedAt: Date = new Date()) {
    return await this.db.domain.update({
      where: { id },
      data: { lastNotifiedAt },
    });
  }

  public async findDomainsNotCheckedInLastDays(days: number) {
    const date = new Date();
    date.setDate(date.getDate() - days);

    return await this.db.domain.findMany({
      where: {
        OR: [
          {
            lastCheckedAt: {
              lt: date,
            },
          },
          {
            lastCheckedAt: null,
          },
        ],
      },
    });
  }
}
