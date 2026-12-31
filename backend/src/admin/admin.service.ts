import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { UserRole } from '@prisma/client';
import { Queue } from 'bullmq';
import { DomainsService } from '@src/domains/domains.service';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { UsersService } from '@src/users/users.service';
import { AdminRepository } from './admin.repository';
import { PaginationQueryDto } from './dto/paginationQuery.dto';

const DISPLAYED_FAILED_JOBS = 20;

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly adminRepository: AdminRepository,
    private readonly usersService: UsersService,
    private readonly domainsService: DomainsService,
    @InjectQueue(SSL_CERTIFICATES_QUEUE) private readonly sslQueue: Queue,
  ) {}

  public async getStats() {
    return this.adminRepository.getStats();
  }

  public async findUsers(query: PaginationQueryDto) {
    return this.adminRepository.findUsers(query);
  }

  public async updateRole(adminId: string, userId: string, role: UserRole) {
    this.assertNotSelf(adminId, userId);
    this.logger.log(`Admin ${adminId} changes role of user ${userId} to ${role}`);
    return this.usersService.updateRole(userId, role);
  }

  public async removeUser(adminId: string, userId: string) {
    this.assertNotSelf(adminId, userId);
    this.logger.log(`Admin ${adminId} removes user ${userId}`);
    await this.usersService.deleteUser(userId);
  }

  public async findDomains(query: PaginationQueryDto) {
    return this.adminRepository.findDomains(query);
  }

  public async refreshDomain(id: string) {
    return this.domainsService.updateDomainExpirationDates(id);
  }

  public async removeDomain(adminId: string, id: string) {
    this.logger.log(`Admin ${adminId} removes domain ${id}`);
    return this.domainsService.remove(id);
  }

  public async getQueue() {
    const [counts, workers, failedJobs] = await Promise.all([
      this.sslQueue.getJobCounts('active', 'waiting', 'delayed', 'completed', 'failed'),
      this.sslQueue.getWorkersCount(),
      this.sslQueue.getFailed(0, DISPLAYED_FAILED_JOBS - 1),
    ]);

    return {
      counts,
      workers,
      failedJobs: failedJobs.map(({ id, name, data, failedReason, finishedOn }) => ({
        id,
        name,
        data,
        failedReason,
        failedAt: finishedOn ? new Date(finishedOn) : null,
      })),
    };
  }

  public async retryFailedJobs() {
    await this.sslQueue.retryJobs({ state: 'failed' });
  }

  /** Prevents admins from locking themselves out */
  private assertNotSelf(adminId: string, userId: string) {
    if (adminId === userId) {
      throw new ForbiddenException('You cannot change your own account from the admin panel');
    }
  }
}
