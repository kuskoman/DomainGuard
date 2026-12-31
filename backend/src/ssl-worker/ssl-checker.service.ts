import { Injectable } from '@nestjs/common';
import { isIP } from 'net';
import { createNotPublicAddressError, isPublicAddress, publicLookup } from './publicLookup';
import * as tls from 'tls';

const HTTPS_PORT = 443;
const CONNECTION_TIMEOUT = 10 * 1000;

@Injectable()
export class SslCheckerService {
  /** Connects to the host and returns expiration date of the certificate it presents. */
  public async checkSslExpiration(hostname: string, port = HTTPS_PORT): Promise<Date> {
    // lookup is not used for IP addresses
    if (isIP(hostname) && !isPublicAddress(hostname)) {
      throw createNotPublicAddressError(hostname);
    }

    return new Promise((resolve, reject) => {
      const socket = tls.connect({
        host: hostname,
        port,
        servername: hostname,
        // users control DNS of their domains, so they could point them at the internal network
        lookup: publicLookup,
        // expired or self-signed certificates have to be checked as well
        rejectUnauthorized: false,
        timeout: CONNECTION_TIMEOUT,
      });

      socket.on('secureConnect', () => {
        const { valid_to: validTo } = socket.getPeerCertificate();
        socket.destroy();

        if (!validTo) {
          reject(new Error('Could not retrieve certificate expiration'));
          return;
        }
        resolve(new Date(validTo));
      });

      socket.on('timeout', () =>
        socket.destroy(Object.assign(new Error('Connection timed out'), { code: 'ETIMEDOUT' })),
      );
      socket.on('error', reject);
    });
  }
}
