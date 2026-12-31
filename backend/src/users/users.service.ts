import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { DbService } from '@src/lib/db/db.service';
import { EncryptionService } from '@src/encryption/encryption.service';
import { UserCustomCreateInput, UserCustomUpdateInput } from './users.interfaces';
import { EmailsService } from '@src/emails/emails.service';
import { TokenPurpose } from '@src/tokens/tokens.interfaces';
import { TokensService } from '@src/tokens/tokens.service';
import { SessionsService } from '@src/sessions/sessions.service';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly db: DbService,
    private readonly encryptionService: EncryptionService,
    private readonly sessionsService: SessionsService,
    private readonly tokensService: TokensService,
    private readonly emailsService: EmailsService,
  ) {}

  public async registerUser(userInput: UserCustomCreateInput) {
    const user = await this.createUser(userInput);
    const accessToken = await this.sessionsService.createSession(user.id);

    // the account can be used without a verified email, so it is not a reason to fail
    this.sendVerificationEmail(user.id).catch((error: Error) =>
      this.logger.error(`Error sending verification email: ${error.message}`),
    );

    return { accessToken, user };
  }

  public async sendVerificationEmail(id: string) {
    const user = await this.findUserById(id);
    if (user.emailVerifiedAt) {
      throw new UnprocessableEntityException('Email is already verified');
    }

    const token = await this.tokensService.createToken(TokenPurpose.EmailVerification, id);
    await this.emailsService.queueEmailVerification(user.email, token);
  }

  public async verifyEmail(token: string) {
    const id = await this.useToken(TokenPurpose.EmailVerification, token);
    return this.updateUser(id, { emailVerifiedAt: new Date() });
  }

  public async sendPasswordResetEmail(email: string) {
    const user = await this.findUserByEmail(email);
    const token = await this.tokensService.createToken(TokenPurpose.PasswordReset, user.id);
    await this.emailsService.queuePasswordReset(user.email, token);
  }

  public async resetPassword(token: string, newPassword: string) {
    const id = await this.useToken(TokenPurpose.PasswordReset, token);
    const { emailVerifiedAt } = await this.findUserById(id);

    const passwordDigest = await this.encryptionService.hash(newPassword);
    // the token was received in an email, so the address is verified as well
    await this.db.user.update({
      where: { id },
      data: { passwordDigest, emailVerifiedAt: emailVerifiedAt ?? new Date() },
    });
    await this.sessionsService.deleteAllSessionsForUser(id);
  }

  public async createUser(userInput: UserCustomCreateInput) {
    const existingUser = await this.db.user.findUnique({ where: { email: userInput.email } });
    if (existingUser) {
      throw new BadRequestException('User with this email already exists');
    }

    const { password, ...restOfUser } = userInput;
    const passwordDigest = await this.encryptionService.hash(password);
    const userData: Prisma.UserCreateInput = { ...restOfUser, passwordDigest };

    return this.db.user.create({ data: userData });
  }

  public async findAllUsers() {
    return this.db.user.findMany();
  }

  public async findUserByEmail(email: string) {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user) {
      throw new NotFoundException(`User with email ${email} not found`);
    }

    return user;
  }

  public async findUserById(id: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }

  public async updateUser(id: string, userData: UserCustomUpdateInput) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return this.db.user.update({ where: { id }, data: userData });
  }

  public async deleteUser(id: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    // the user is deleted first, so a new session cannot be created in the meantime
    const deletedUser = await this.db.user.delete({ where: { id } });
    await this.sessionsService.deleteAllSessionsForUser(id);
    return deletedUser;
  }

  public async changePassword(id: string, sessionId: string, currentPassword: string, newPassword: string) {
    await this.verifyPassword(id, currentPassword);

    const passwordDigest = await this.encryptionService.hash(newPassword);
    await this.db.user.update({ where: { id }, data: { passwordDigest } });
    await this.sessionsService.deleteOtherSessionsForUser(id, sessionId);
    await this.tokensService.deleteToken(TokenPurpose.PasswordReset, id);
  }

  public async deleteAccount(id: string, password: string) {
    await this.verifyPassword(id, password);
    return this.deleteUser(id);
  }

  public async updateRole(id: string, role: UserRole) {
    return this.updateUser(id, { role });
  }

  private async useToken(purpose: TokenPurpose, token: string) {
    const userId = await this.tokensService.useToken(purpose, token);
    if (!userId) {
      throw new UnprocessableEntityException('The link is invalid or expired');
    }
    return userId;
  }

  private async verifyPassword(id: string, password: string) {
    const user = await this.findUserById(id);
    const isPasswordValid = await this.encryptionService.compare(password, user.passwordDigest);
    if (!isPasswordValid) {
      throw new UnprocessableEntityException('Invalid password');
    }
  }
}
