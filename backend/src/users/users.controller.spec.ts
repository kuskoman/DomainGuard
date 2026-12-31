import { Test, TestingModule } from '@nestjs/testing';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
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
  };
  const usersServiceMock = {
    registerUser: jest.fn().mockResolvedValue({ user: testUser, accessToken: 'token' }),
    findUserById: jest.fn().mockResolvedValue(testUser),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersServiceMock }],
    })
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
      });
    });
  });
});
