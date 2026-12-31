import { ExpirationMetadata } from '@src/domains/domains-expiration/domain-expiration.interfaces';

const DAY = 24 * 60 * 60 * 1000;

export const DOMAIN_EXPIRES_IN_DAYS = 10;
export const DOMAIN_RENEWAL_IN_DAYS = 20;
export const CERTIFICATE_EXPIRES_IN_DAYS = 3;

/** Domains with this prefix behave as if whois did not return any data */
export const UNKNOWN_DOMAIN_PREFIX = 'unknown-';

const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

export const domainsExpirationServiceMock = {
  getExpirationMetadata: async (domain: string): Promise<ExpirationMetadata | null> => {
    if (domain.startsWith(UNKNOWN_DOMAIN_PREFIX)) {
      return null;
    }

    return {
      expirationDate: daysFromNow(DOMAIN_EXPIRES_IN_DAYS),
      renewalDate: daysFromNow(DOMAIN_RENEWAL_IN_DAYS),
    };
  },
};

export const crtshServiceMock = {
  getHostnames: async (domain: string) => [domain, `www.${domain}`],
};

export const checkSslExpirationMock = async () => daysFromNow(CERTIFICATE_EXPIRES_IN_DAYS);
