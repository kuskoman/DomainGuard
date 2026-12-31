export type UserRole = "USER" | "ADMIN";

export interface UserDetailsResponse {
  email: string;
  id: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  emailNotifications: boolean;
}

export interface UserRegisterResponse {
  user: UserDetailsResponse;
  accessToken: string;
}

export interface SessionResponse {
  sessionId: string;
  createdAt: string;
}
