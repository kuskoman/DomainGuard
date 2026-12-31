import type { UserRole } from "./users.responses";

export interface Page<T> {
  items: T[];
  total: number;
}

export interface AdminStats {
  users: number;
  domains: number;
  certificates: number;
  expiringDomains: number;
  expiringCertificates: number;
  unreachableCertificates: number;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  createdAt: string;
  domains: number;
}

export interface AdminDomain {
  id: string;
  name: string;
  expirationDate: string | null;
  lastCheckedAt: string | null;
  user: { id: string; email: string };
  certificates: number;
}

export interface AdminQueue {
  counts: Record<"active" | "waiting" | "delayed" | "completed" | "failed", number>;
  workers: number;
  failedJobs: {
    id: string;
    name: string;
    data: Record<string, string>;
    failedReason: string;
    failedAt: string | null;
  }[];
}
