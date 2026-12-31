import { ConfigType, registerAs } from '@nestjs/config';

export const DOMAINS_CONFIG_KEY = 'DOMAINS_CONFIG_KEY';

export const domainsConfig = registerAs(DOMAINS_CONFIG_KEY, () => ({
  domainExpirationCheckIntervalDays: 1,
  sslCertificateExpirationCheckIntervalHours: 8,
  // unverified domains are not checked, so the application cannot be used to scan servers of other people
  verificationRequired: process.env.DOMAIN_VERIFICATION_REQUIRED !== 'false',
}));

export type DomainsConfig = ConfigType<typeof domainsConfig>;
