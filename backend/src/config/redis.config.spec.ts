import { redisConfig } from './redis.config';

describe(String(redisConfig.KEY), () => {
  const originalUrl = process.env.REDIS_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = originalUrl;
    }
  });

  it('should return the url from process.env.REDIS_URL', () => {
    process.env.REDIS_URL = 'redis://test:6379';
    expect(redisConfig()).toEqual({ url: 'redis://test:6379' });
  });

  it('should throw an error if process.env.REDIS_URL is not set', () => {
    delete process.env.REDIS_URL;
    expect(() => redisConfig()).toThrow('Missing environment variable REDIS_URL');
  });
});
