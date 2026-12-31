import type { DomainListItem } from "@/api/interfaces/domains.responses";

const NEW_DOMAIN_TIME = 60 * 1000;

const isChecked = ({ lastCheckedAt }: { lastCheckedAt: string | null }) => !!lastCheckedAt;

/** Hostnames of a new domain can appear some time after all known certificates are checked */
export const isCheckFinished = (domain: DomainListItem, now = Date.now()): boolean =>
  now - new Date(domain.createdAt).getTime() > NEW_DOMAIN_TIME &&
  isChecked(domain) &&
  domain.sslCertificates.every(isChecked);
