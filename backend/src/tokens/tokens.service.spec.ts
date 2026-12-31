import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from '@src/lib/redis/redis.service';
import { TokenPurpose } from './tokens.interfaces';
import { TokensService } from './tokens.service';

describe(TokensService.name, () => {
  let service: TokensService;
  let storage: Map<string, string>;

  const redisServiceMock = {
    set: jest.fn(async (key: string, value: string) => storage.set(key, value)),
    get: jest.fn(async (key: string) => storage.get(key) ?? null),
    del: jest.fn(async (key: string) => +storage.delete(key)),
  };

  beforeEach(async () => {
    storage = new Map();
    const module: TestingModule = await Test.createTestingModule({
      providers: [TokensService, { provide: RedisService, useValue: redisServiceMock }],
    }).compile();

    service = module.get<TokensService>(TokensService);
  });

  it('should save only the hash, with expiration time', async () => {
    const token = await service.createToken(TokenPurpose.PasswordReset, '1');
    const [, secret] = Buffer.from(token, 'base64url').toString().split(':');
    expect(redisServiceMock.set).toHaveBeenLastCalledWith('token:password-reset:1', expect.any(String), 3600);
    expect([...storage.values()].join()).not.toContain(secret);
  });

  it('should accept a token only once, also when it is used at the same time', async () => {
    const token = await service.createToken(TokenPurpose.PasswordReset, '1');
    const results = await Promise.all([1, 2].map(() => service.useToken(TokenPurpose.PasswordReset, token)));
    expect(results.filter(Boolean)).toEqual(['1']);
    await expect(service.useToken(TokenPurpose.PasswordReset, token)).resolves.toBeNull();
  });

  it('should reject a replaced token and a token with another purpose', async () => {
    const oldToken = await service.createToken(TokenPurpose.PasswordReset, '1');
    const verificationToken = await service.createToken(TokenPurpose.EmailVerification, '1');
    await service.createToken(TokenPurpose.PasswordReset, '1');

    await expect(service.useToken(TokenPurpose.PasswordReset, oldToken)).resolves.toBeNull();
    await expect(service.useToken(TokenPurpose.PasswordReset, verificationToken)).resolves.toBeNull();
  });

  it.each(['', 'invalid', '1', '1:', '1:a:b'])('should reject a malformed token "%s"', async (value) => {
    await service.createToken(TokenPurpose.PasswordReset, '1');
    const token = Buffer.from(value).toString('base64url');
    await expect(service.useToken(TokenPurpose.PasswordReset, token)).resolves.toBeNull();
  });
});
