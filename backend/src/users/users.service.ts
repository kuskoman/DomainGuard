import { Injectable, NotFoundException, BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { DbService } from '@src/lib/db/db.service';
import { EncryptionService } from '@src/encryption/encryption.service';
import { UserCustomCreateInput, UserCustomUpdateInput } from './users.interfaces';
import { SessionsService } from '@src/sessions/sessions.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DbService,
    private readonly encryptionService: EncryptionService,
    private readonly sessionsService: SessionsService,
  ) {}

  public async registerUser(userInput: UserCustomCreateInput) {
    const user = await this.createUser(userInput);
    const accessToken = await this.sessionsService.createSession(user.id);
    return { accessToken, user };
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
  }

  public async deleteAccount(id: string, password: string) {
    await this.verifyPassword(id, password);
    return this.deleteUser(id);
  }

  public async updateRole(id: string, role: UserRole) {
    return this.updateUser(id, { role });
  }

  private async verifyPassword(id: string, password: string) {
    const user = await this.findUserById(id);
    const isPasswordValid = await this.encryptionService.compare(password, user.passwordDigest);
    if (!isPasswordValid) {
      throw new UnprocessableEntityException('Invalid password');
    }
  }
}
