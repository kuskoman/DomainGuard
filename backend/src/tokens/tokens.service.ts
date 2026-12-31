import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { RedisService } from '@src/lib/redis/redis.service';
import { TokenPurpose } from './tokens.interfaces';

const HOUR = 60 * 60;
const SECRET_BYTES = 32;

const EXPIRATION_TIMES: Record<TokenPurpose, number> = {
  [TokenPurpose.PasswordReset]: HOUR,
  [TokenPurpose.EmailVerification]: 24 * HOUR,
};

/** Single-use tokens sent in emails. Only hashes are saved, and a new token replaces the previous one. */
@Injectable()
export class TokensService {
  constructor(private readonly redisService: RedisService) {}

  public async createToken(purpose: TokenPurpose, userId: string): Promise<string> {
    const secret = randomBytes(SECRET_BYTES).toString('hex');
    await this.redisService.set(this.getKey(purpose, userId), this.hash(secret), EXPIRATION_TIMES[purpose]);
    return Buffer.from(`${userId}:${secret}`).toString('base64url');
  }

  /** Returns ID of the user, or null when the token is invalid, expired or already used. */
  public async useToken(purpose: TokenPurpose, token: string): Promise<string | null> {
    const [userId, secret, ...rest] = Buffer.from(token, 'base64url').toString().split(':');
    if (!userId || !secret || rest.length > 0) {
      return null;
    }

    const key = this.getKey(purpose, userId);
    const savedHash = await this.redisService.get(key);
    if (!savedHash || !timingSafeEqual(Buffer.from(savedHash), Buffer.from(this.hash(secret)))) {
      return null;
    }

    // only one of simultaneous requests can delete the key
    const deletedKeys = await this.redisService.del(key);
    return deletedKeys === 1 ? userId : null;
  }

  public async deleteToken(purpose: TokenPurpose, userId: string) {
    await this.redisService.del(this.getKey(purpose, userId));
  }

  private getKey(purpose: TokenPurpose, userId: string) {
    return `token:${purpose}:${userId}`;
  }

  /** Secrets are long and random, so unlike passwords they do not need a slow hash. */
  private hash(secret: string) {
    return createHash('sha256').update(secret).digest('hex');
  }
}
