export type ExpiryStatus = "unknown" | "expired" | "critical" | "soon" | "ok";

const DAY = 24 * 60 * 60 * 1000;
const SCALE_DAYS = 365;

export const CRITICAL_DAYS = 7;
export const SOON_DAYS = 30;

/** Marks displayed on the scale above lists */
export const SCALE_MARKS = [
  { days: CRITICAL_DAYS, label: "7 days" },
  { days: SOON_DAYS, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: SCALE_DAYS, label: "1 year" },
] as const;

export const getDaysLeft = (date: string | null, now = Date.now()): number | null =>
  date === null ? null : Math.floor((new Date(date).getTime() - now) / DAY);

export const getExpiryStatus = (daysLeft: number | null): ExpiryStatus => {
  if (daysLeft === null) return "unknown";
  if (daysLeft < 0) return "expired";
  if (daysLeft < CRITICAL_DAYS) return "critical";
  if (daysLeft < SOON_DAYS) return "soon";
  return "ok";
};

/** Position on the scale in percents. Square root leaves more space for the nearest days, which matter the most. */
export const getScalePosition = (daysLeft: number): number => {
  const days = Math.min(Math.max(daysLeft, 0), SCALE_DAYS);
  return Math.sqrt(days / SCALE_DAYS) * 100;
};

export const formatDaysLeft = (daysLeft: number | null): string => {
  if (daysLeft === null) return "Unknown";
  if (daysLeft < 0) return "Expired";
  if (daysLeft === 0) return "Today";
  return daysLeft === 1 ? "1 day" : `${daysLeft} days`;
};

/** Checks take a few seconds, so after this time they must have failed */
const CHECK_TIME = 20 * 1000;

export const formatPendingCheck = (createdAt: string, now = Date.now()): string =>
  now - new Date(createdAt).getTime() < CHECK_TIME ? "Checking…" : "Could not be checked yet";

/** The nearest expiration first, unknown dates last */
export const byExpirationDate = (
  a: { expirationDate: string | null },
  b: { expirationDate: string | null }
): number => {
  if (a.expirationDate === b.expirationDate) return 0;
  if (a.expirationDate === null) return 1;
  if (b.expirationDate === null) return -1;
  return new Date(a.expirationDate).getTime() - new Date(b.expirationDate).getTime();
};
