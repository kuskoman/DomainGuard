import { getQueueToken } from '@nestjs/bullmq';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DomainsService } from '@src/domains/domains.service';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { UsersService } from '@src/users/users.service';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';

describe(AdminService.name, () => {
  let service: AdminService;

  const adminId = 'admin-id';
  const usersServiceMock = { updateRole: jest.fn(), deleteUser: jest.fn() };
  const domainsServiceMock = { remove: jest.fn(), updateDomainExpirationDates: jest.fn() };
  const queueMock = {
    getJobCounts: jest.fn().mockResolvedValue({ failed: 1 }),
    getWorkersCount: jest.fn().mockResolvedValue(1),
    getFailed: jest.fn(),
    retryJobs: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: AdminRepository, useValue: {} },
        { provide: UsersService, useValue: usersServiceMock },
        { provide: DomainsService, useValue: domainsServiceMock },
        { provide: getQueueToken(SSL_CERTIFICATES_QUEUE), useValue: queueMock },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should manage other users', async () => {
    await service.updateRole(adminId, 'user-id', 'ADMIN');
    await service.removeUser(adminId, 'user-id');
    expect(usersServiceMock.updateRole).toHaveBeenCalledWith('user-id', 'ADMIN');
    expect(usersServiceMock.deleteUser).toHaveBeenCalledWith('user-id');
  });

  it('should not allow admins to change their own accounts', async () => {
    await expect(service.updateRole(adminId, adminId, 'USER')).rejects.toThrow(ForbiddenException);
    await expect(service.removeUser(adminId, adminId)).rejects.toThrow(ForbiddenException);
    expect(usersServiceMock.updateRole).not.toHaveBeenCalled();
    expect(usersServiceMock.deleteUser).not.toHaveBeenCalled();
  });

  it('should manage domains', async () => {
    await service.refreshDomain('1');
    await service.removeDomain(adminId, '1');
    expect(domainsServiceMock.updateDomainExpirationDates).toHaveBeenCalledWith('1');
    expect(domainsServiceMock.remove).toHaveBeenCalledWith('1');
  });

  it('should return the state of the queue', async () => {
    queueMock.getFailed.mockResolvedValueOnce([
      { id: '1', name: 'refresh-domain', data: { domainId: '1' }, failedReason: 'error', finishedOn: 0 },
      { id: '2', name: 'refresh-domain', data: { domainId: '2' }, failedReason: 'error', finishedOn: 1000 },
    ]);

    const { counts, workers, failedJobs } = await service.getQueue();
    expect({ counts, workers }).toEqual({ counts: { failed: 1 }, workers: 1 });
    expect(failedJobs[0].failedAt).toBeNull();
    expect(failedJobs[1]).toEqual({
      id: '2',
      name: 'refresh-domain',
      data: { domainId: '2' },
      failedReason: 'error',
      failedAt: new Date(1000),
    });
  });

  it('should retry failed jobs', async () => {
    await service.retryFailedJobs();
    expect(queueMock.retryJobs).toHaveBeenCalledWith({ state: 'failed' });
  });
});
