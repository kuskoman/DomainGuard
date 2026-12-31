import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { UsersService } from '@src/users/users.service';
import { RequestWithAuth } from '../auth.interfaces';

/** Has to be used after LoggedGuard. Role is always read from the database, so revoking it works immediately. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { userId } = context.switchToHttp().getRequest<RequestWithAuth>();
    const user = userId && (await this.usersService.findUserById(userId));

    if (!user || user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Admin role is required');
    }

    return true;
  }
}
