import { ConfigType, registerAs } from '@nestjs/config';

export const BASE_CONFIG_KEY = 'BASE_CONFIG_KEY';

export const ONE_MONTH = 30 * 24 * 60 * 60;

const DEFAULT_AUTH_RATE_LIMIT = 10;

/** Number of proxies or their addresses, see https://expressjs.com/en/guide/behind-proxies.html */
const parseTrustProxy = (value?: string): number | string | false => {
  if (!value) return false;
  return Number.isInteger(+value) ? +value : value;
};

export const baseConfig = registerAs(BASE_CONFIG_KEY, () => ({
  port: +(process.env.PORT || 3000),
  swaggerEnabled: process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test',
  sessionTime: +(process.env.SESSION_TIME || ONE_MONTH),
  authRateLimit: +(process.env.AUTH_RATE_LIMIT || DEFAULT_AUTH_RATE_LIMIT),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
}));

export type BaseConfig = ConfigType<typeof baseConfig>;
