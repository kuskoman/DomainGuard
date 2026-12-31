import { Injectable, Logger } from '@nestjs/common';
import { promises as dns } from 'dns';

export const VERIFICATION_SUBDOMAIN = '_domainguard';

const NOT_FOUND_CODES = ['ENOTFOUND', 'ENODATA'];

@Injectable()
export class DomainsOwnershipService {
  private readonly logger = new Logger(DomainsOwnershipService.name);

  /** Checks if the owner of the domain added a TXT record with the token to its DNS. */
  public async hasVerificationRecord(domain: string, token: string): Promise<boolean> {
    try {
      const records = await dns.resolveTxt(`${VERIFICATION_SUBDOMAIN}.${domain}`);
      // long records are divided into chunks
      return records.some((chunks) => chunks.join('').trim() === token);
    } catch (error) {
      const { code, message } = error as NodeJS.ErrnoException;
      if (!code || !NOT_FOUND_CODES.includes(code)) {
        this.logger.warn(`Could not get TXT records of ${domain}: ${message}`);
      }
      return false;
    }
  }
}
