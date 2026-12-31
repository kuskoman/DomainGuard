import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { UsersService } from '@src/users/users.service';
import { AuthService } from './auth.service';
import { UserLoginDto } from './dto/userLoginDto';

describe(AuthController.name, () => {
  let authController: AuthController;

  const authServiceMock = {
    validateUser: jest.fn(),
    login: jest.fn(),
  };

  const usersServiceMock = { sendPasswordResetEmail: jest.fn(), resetPassword: jest.fn(), verifyEmail: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
        { provide: UsersService, useValue: usersServiceMock },
      ],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    authController = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(authController).toBeDefined();
  });

  it('should return a JWT when a valid user attempts to login', async () => {
    const user = { email: 'test@test.com', password: 'password' };
    const token = 'fake_token';

    const loginDto: UserLoginDto = {
      email: user.email,
      password: user.password,
    };

    authServiceMock.validateUser.mockResolvedValue(user);
    authServiceMock.login.mockResolvedValue(token);

    await expect(authController.login(loginDto)).resolves.toEqual(token);
  });

  it('should throw UnauthorizedException when an invalid user attempts to login', async () => {
    const user = { email: 'invalid@test.com', password: 'password' };

    const loginDto: UserLoginDto = {
      email: user.email,
      password: user.password,
    };

    authServiceMock.validateUser.mockResolvedValue(null);

    await expect(authController.login(loginDto)).rejects.toThrow('Invalid credentials');
  });

  it('should not reveal that the account does not exist when resetting a password', () => {
    usersServiceMock.sendPasswordResetEmail.mockRejectedValue(new Error('User not found'));
    expect(authController.forgotPassword({ email: 'invalid@test.com' })).toBeUndefined();
  });
});
