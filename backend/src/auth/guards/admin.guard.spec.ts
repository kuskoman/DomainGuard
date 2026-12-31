import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from '@src/users/users.service';
import { AdminGuard } from './admin.guard';

describe(AdminGuard.name, () => {
  let adminGuard: AdminGuard;

  const usersServiceMock = { findUserById: jest.fn() };
  const createContext = (userId?: string) =>
    ({ switchToHttp: () => ({ getRequest: () => ({ userId }) }) }) as unknown as ExecutionContext;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AdminGuard, { provide: UsersService, useValue: usersServiceMock }],
    }).compile();

    adminGuard = module.get<AdminGuard>(AdminGuard);
  });

  it('should allow an admin', async () => {
    usersServiceMock.findUserById.mockResolvedValueOnce({ role: 'ADMIN' });
    await expect(adminGuard.canActivate(createContext('1'))).resolves.toBe(true);
  });

  it('should reject a regular user', async () => {
    usersServiceMock.findUserById.mockResolvedValueOnce({ role: 'USER' });
    await expect(adminGuard.canActivate(createContext('1'))).rejects.toThrow(ForbiddenException);
  });

  it('should reject a request without a user', async () => {
    await expect(adminGuard.canActivate(createContext())).rejects.toThrow(ForbiddenException);
  });
});
