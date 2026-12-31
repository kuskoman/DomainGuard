import whois from 'whois-json';

export interface ExpirationMetadata {
  expirationDate: Date | null;
  renewalDate: Date | null;
}

export type WhoisResult = Awaited<ReturnType<typeof whois>>;
