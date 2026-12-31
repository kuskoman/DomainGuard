export interface Domain {
  id: string;
  name: string;
  userId: string;
  expirationDate: string | null;
  renewalDate: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DomainDetails extends Domain {
  sslCertificates: SslCertificate[];
}

export interface SslCertificate {
  id: string;
  hostname: string;
  expirationDate: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}
