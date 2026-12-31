import { getDaysLeft, getExpiryStatus, SOON_DAYS } from "./expiry";

type SubdomainStatus = "valid" | "soon" | "expired" | "none" | "pending";

interface CheckedHostname {
  expirationDate: string | null;
  lastCheckedAt: string | null;
}

const LABELS: Record<SubdomainStatus, string> = {
  valid: "Valid",
  soon: `Expiring within ${SOON_DAYS} days`,
  expired: "Expired",
  none: "Without a certificate",
  pending: "Waiting for a check",
};

const getStatus = ({ expirationDate, lastCheckedAt }: CheckedHostname): SubdomainStatus => {
  switch (getExpiryStatus(getDaysLeft(expirationDate))) {
    case "ok":
      return "valid";
    case "soon":
    case "critical":
      return "soon";
    case "expired":
      return "expired";
    case "unknown":
      return lastCheckedAt ? "none" : "pending";
  }
};

/** Number of hostnames in every state. Waiting ones are included only when there are any. */
export const getSubdomainStatistics = (hostnames: CheckedHostname[]) => {
  const statuses = hostnames.map(getStatus);
  return (Object.keys(LABELS) as SubdomainStatus[])
    .map((status) => ({ status, label: LABELS[status], count: statuses.filter((value) => value === status).length }))
    .filter(({ status, count }) => status !== "pending" || count > 0);
};
