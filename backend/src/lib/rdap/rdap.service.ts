import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { lastValueFrom } from 'rxjs';
import { RdapBootstrap, RdapDomain } from './rdap.interfaces';

const BOOTSTRAP_URL = 'https://data.iana.org/rdap/dns.json';
const DAY = 24 * 60 * 60 * 1000;
const TIMEOUT = 10 * 1000;

/** RDAP is a successor of whois. Responses have a common format, but some country domains do not support it. */
@Injectable()
export class RdapService {
  private readonly logger = new Logger(RdapService.name);
  private servers = new Map<string, string>();
  private serversExpireAt = 0;

  constructor(private readonly httpService: HttpService) {}

  /** Returns null when the date is not available in RDAP */
  public async getExpirationDate(domain: string): Promise<Date | null> {
    try {
      const server = await this.findServer(domain);
      if (!server) {
        return null;
      }

      const { events } = await this.get<RdapDomain>(new URL(`domain/${domain}`, server).toString());
      const expiration = events?.find(({ eventAction }) => eventAction === 'expiration');
      const date = expiration && new Date(expiration.eventDate);
      return date && !isNaN(date.getTime()) ? date : null;
    } catch (error) {
      this.logger.warn(`Could not get RDAP data of ${domain}: ${(error as Error).message}`);
      return null;
    }
  }

  private async findServer(domain: string) {
    if (Date.now() > this.serversExpireAt) {
      const { services } = await this.get<RdapBootstrap>(BOOTSTRAP_URL);
      this.servers = new Map(
        services.flatMap(([topLevelDomains, urls]) => {
          const url = urls.find((value) => value.startsWith('https://'));
          return url ? topLevelDomains.map((name): [string, string] => [name, url]) : [];
        }),
      );
      this.serversExpireAt = Date.now() + DAY;
    }

    return this.servers.get(domain.split('.').pop() as string);
  }

  private async get<T>(url: string): Promise<T> {
    const { data } = await lastValueFrom(this.httpService.get<T>(url, { timeout: TIMEOUT }));
    return data;
  }
}
