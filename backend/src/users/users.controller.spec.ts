import { Test, TestingModule } from '@nestjs/testing';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { ThrottlerGuard } from '@nestjs/throttler';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe(UsersController.name, () => {
  let controller: UsersController;

  const testUser = {
    id: '1',
    email: 'test@example.com',
    passwordDigest: 'digest',
    firstName: 'Test',
    lastName: null,
    role: 'USER',
    emailVerifiedAt: null,
    emailNotifications: true,
  };
  const usersServiceMock = {
    registerUser: jest.fn().mockResolvedValue({ user: testUser, accessToken: 'token' }),
    findUserById: jest.fn().mockResolvedValue(testUser),
    updateUser: jest.fn().mockResolvedValue(testUser),
    changePassword: jest.fn(),
    deleteAccount: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersServiceMock }],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LoggedGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  describe('register', () => {
    it('should register a user', async () => {
      const registerDto = { email: testUser.email, password: 'testPassword' };
      const { accessToken, user } = await controller.register(registerDto);

      expect(accessToken).toEqual('token');
      expect(user).toMatchObject({ id: testUser.id, email: testUser.email });
      expect(user).not.toHaveProperty('passwordDigest');
      expect(usersServiceMock.registerUser).toHaveBeenCalledWith(registerDto);
    });
  });

  describe('me', () => {
    it('should return the current user without the password digest', async () => {
      await expect(controller.me(testUser.id)).resolves.toEqual({
        id: testUser.id,
        email: testUser.email,
        firstName: testUser.firstName,
        lastName: testUser.lastName,
        role: 'USER',
        isEmailVerified: false,
        emailNotifications: true,
      });
    });

    it('should update only names', async () => {
      const updateDto = { firstName: 'Jan', lastName: 'Kowalski', emailNotifications: false, role: 'ADMIN' };
      await controller.update(testUser.id, updateDto);
      expect(usersServiceMock.updateUser).toHaveBeenCalledWith(testUser.id, {
        firstName: 'Jan',
        lastName: 'Kowalski',
        emailNotifications: false,
      });
    });

    it('should change the password', async () => {
      await controller.changePassword('1', 'session', { currentPassword: 'old', newPassword: 'newPassword' });
      expect(usersServiceMock.changePassword).toHaveBeenCalledWith('1', 'session', 'old', 'newPassword');
    });

    it('should delete the account', async () => {
      await controller.deleteAccount('1', { password: 'testPassword' });
      expect(usersServiceMock.deleteAccount).toHaveBeenCalledWith('1', 'testPassword');
    });
  });
});
