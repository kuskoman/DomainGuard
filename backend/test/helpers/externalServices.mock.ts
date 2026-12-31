import { EmailMessage } from '@src/emails/mailer.service';
import { ExpirationMetadata } from '@src/domains/domains-expiration/domain-expiration.interfaces';

const DAY = 24 * 60 * 60 * 1000;

export const DOMAIN_EXPIRES_IN_DAYS = 10;
export const DOMAIN_RENEWAL_IN_DAYS = 20;
export const CERTIFICATE_EXPIRES_IN_DAYS = 3;

/** Domains with this prefix behave as if whois did not return any data */
export const UNKNOWN_DOMAIN_PREFIX = 'unknown-';

/** Hosts with this prefix do not accept connections */
export const UNREACHABLE_HOSTNAME_PREFIX = 'unreachable.';

/** crt.sh returns errors for domains with this prefix */
export const CRTSH_UNAVAILABLE_PREFIX = 'crtsh-unavailable-';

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
  getHostnames: async (domain: string) => {
    if (domain.startsWith(CRTSH_UNAVAILABLE_PREFIX)) {
      throw new Error('CRTSH: Exception while querying crt.sh');
    }

    return [domain, `www.${domain}`, `${UNREACHABLE_HOSTNAME_PREFIX}${domain}`];
  },
};

export const sslCheckerServiceMock = {
  checkSslExpiration: async (hostname: string) => {
    if (hostname.startsWith(UNREACHABLE_HOSTNAME_PREFIX)) {
      throw Object.assign(new Error('Connection timed out'), { code: 'ETIMEDOUT' });
    }

    return daysFromNow(CERTIFICATE_EXPIRES_IN_DAYS);
  },
};

export const domainsOwnershipServiceMock = {
  /** TXT records by domain names */
  records: new Map<string, string>(),
  hasVerificationRecord: async (domain: string, token: string) =>
    domainsOwnershipServiceMock.records.get(domain) === token,
};

export const mailerServiceMock = {
  sentEmails: [] as EmailMessage[],
  send: async (email: EmailMessage) => {
    mailerServiceMock.sentEmails.push(email);
  },
};
