import { User, UserRole } from '@prisma/client';

export class UserResponseDto {
  constructor(user: User) {
    this.email = user.email;
    this.id = user.id;
    this.firstName = user.firstName;
    this.lastName = user.lastName;
    this.role = user.role;
    this.isEmailVerified = !!user.emailVerifiedAt;
    this.emailNotifications = user.emailNotifications;
  }

  email: string;
  id: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  emailNotifications: boolean;
}
