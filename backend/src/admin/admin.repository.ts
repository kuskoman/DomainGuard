import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DbService } from '@src/lib/db/db.service';
import { PaginationQueryDto } from './dto/paginationQuery.dto';

const DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class AdminRepository {
  constructor(private readonly db: DbService) {}

  public async getStats() {
    const now = new Date();
    const expiringWithin = (days: number) => ({ gt: now, lt: new Date(now.getTime() + days * DAY) });

    const [users, domains, certificates, expiringDomains, expiringCertificates, unreachableCertificates] =
      await this.db.$transaction([
        this.db.user.count(),
        this.db.domain.count(),
        this.db.sslCertificate.count(),
        this.db.domain.count({ where: { expirationDate: expiringWithin(30) } }),
        this.db.sslCertificate.count({ where: { expirationDate: expiringWithin(7) } }),
        this.db.sslCertificate.count({ where: { lastError: { not: null } } }),
      ]);

    return { users, domains, certificates, expiringDomains, expiringCertificates, unreachableCertificates };
  }

  public async findUsers({ search, page, limit }: PaginationQueryDto) {
    const where: Prisma.UserWhereInput = search ? { email: { contains: search, mode: 'insensitive' } } : {};

    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({
        where,
        // password digest must never leave the database here
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          createdAt: true,
          _count: { select: { domains: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.user.count({ where }),
    ]);

    return { items: items.map(({ _count, ...user }) => ({ ...user, domains: _count.domains })), total };
  }

  public async findDomains({ search, page, limit }: PaginationQueryDto) {
    const where: Prisma.DomainWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};

    const [items, total] = await this.db.$transaction([
      this.db.domain.findMany({
        where,
        select: {
          id: true,
          name: true,
          expirationDate: true,
          lastCheckedAt: true,
          user: { select: { id: true, email: true } },
          _count: { select: { sslCertificates: true } },
        },
        orderBy: [{ expirationDate: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.domain.count({ where }),
    ]);

    return {
      items: items.map(({ _count, ...domain }) => ({ ...domain, certificates: _count.sslCertificates })),
      total,
    };
  }
}
