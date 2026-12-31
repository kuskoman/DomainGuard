import { Injectable, NotFoundException } from '@nestjs/common';
import { User } from '@prisma/client';
import { EncryptionService } from '@src/encryption/encryption.service';
import { UsersService } from '@src/users/users.service';
import { SessionsService } from '@src/sessions/sessions.service';

/** bcrypt hash of a random string, with the same cost as real digests */
const DUMMY_DIGEST = '$2b$10$oe5qubpzNoCCz4sA1a/mC.RCxLKbAbeXk4oRtaZRXDEzukzGzjQ0K';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly encryptionService: EncryptionService,
    private readonly sessionsService: SessionsService,
  ) {}

  public async validateUser(email: string, password: string) {
    const user = await this.findUser(email);
    // password is compared even if there is no such user, otherwise response time would reveal which emails are registered
    const isPasswordValid = await this.encryptionService.compare(password, user?.passwordDigest ?? DUMMY_DIGEST);

    if (!user || !isPasswordValid) {
      return null;
    }

    return user;
  }

  private async findUser(email: string): Promise<User | null> {
    try {
      return await this.usersService.findUserByEmail(email);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return null;
      }
      throw error;
    }
  }

  public async login(user: User) {
    const token = await this.sessionsService.createSession(user.id);
    return { accessToken: token };
  }
}
