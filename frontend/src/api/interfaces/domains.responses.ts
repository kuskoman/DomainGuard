export interface Domain {
  id: string;
  name: string;
  userId: string;
  expirationDate: string | null;
  renewalDate: string | null;
  lastCheckedAt: string | null;
  /** Value of the TXT record that proves ownership */
  verificationToken: string;
  /** The domain is not checked until its ownership is verified */
  isVerificationPending: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Domain on the list, with data needed for statistics */
export interface DomainListItem extends Domain {
  sslCertificates: Pick<SslCertificate, "hostname" | "expirationDate" | "lastCheckedAt">[];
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
  /** Added by the user, and not found automatically */
  isManual: boolean;
  createdAt: string;
  updatedAt: string;
}
