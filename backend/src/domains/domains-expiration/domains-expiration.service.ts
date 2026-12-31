import { Injectable, Logger } from '@nestjs/common';
import { getDomain } from 'tldts';
import whois from 'whois-json';
import { RdapService } from '@src/lib/rdap/rdap.service';
import { ExpirationMetadata, WhoisResult } from './domain-expiration.interfaces';
import { findExpirationDate, findRenewalDate } from './whoisDate';

/** Knows current whois servers of all top-level domains */
const IANA_WHOIS_SERVER = 'whois.iana.org';
const UNAVAILABLE_SERVER_CODES = ['ENOTFOUND', 'ECONNREFUSED'];

@Injectable()
export class DomainsExpirationService {
  private readonly logger = new Logger(DomainsExpirationService.name);

  constructor(private readonly rdapService: RdapService) {}

  public async getExpirationMetadata(domain: string): Promise<ExpirationMetadata | null> {
    this.logger.log(`Getting expiration date for domain ${domain}`);
    // registries do not know subdomains, "www.example.co.uk" expires with "example.co.uk"
    const registeredDomain = getDomain(domain) ?? domain;

    const rdapExpirationDate = await this.rdapService.getExpirationDate(registeredDomain);
    if (rdapExpirationDate) {
      this.logger.log(`Got expiration date from RDAP for domain ${domain}: ${rdapExpirationDate.toISOString()}`);
      return { expirationDate: rdapExpirationDate, renewalDate: null };
    }

    const whoisData = this.extractWhoisData(await this.lookupWhois(registeredDomain));
    if (!whoisData) {
      this.logger.warn(`Could not get whois data for domain ${domain}`);
      return null;
    }

    const expirationDate = findExpirationDate(whoisData);
    const renewalDate = findRenewalDate(whoisData);
    if (!expirationDate) {
      this.logger.warn(`Could not get expiration date for domain ${domain}`);
      this.logger.debug(`Whois data: ${JSON.stringify(whoisData)}`);
      return { expirationDate, renewalDate };
    }

    this.logger.log(`Got expiration date for domain ${domain}: ${expirationDate.toISOString()}`);
    return { expirationDate, renewalDate };
  }

  /** The list of servers in the library is outdated, so when a server does not exist anymore, IANA is asked for it. */
  private async lookupWhois(domain: string): Promise<WhoisResult> {
    try {
      return await whois(domain);
    } catch (error) {
      const { code, message } = error as NodeJS.ErrnoException;
      const isServerUnavailable = !!code && UNAVAILABLE_SERVER_CODES.includes(code);
      if (!isServerUnavailable && !message.includes('no whois server is known')) {
        throw error;
      }

      this.logger.warn(`Whois server for ${domain} is not available (${message}), asking IANA`);
      return await whois(domain, { server: IANA_WHOIS_SERVER });
    }
  }

  /**
   * Extracts the whois data from the whois result. If the whois result is an array, it will return the first element.
   * In some cases, the whois result is an array of objects, so as a temporary solution, we will return the first element.
   */
  private extractWhoisData(whoisResult: WhoisResult) {
    if (Array.isArray(whoisResult)) {
      this.logger.log('Whois result is an array, extracting first element');
      return whoisResult[0]?.data;
    }

    return whoisResult;
  }
}
