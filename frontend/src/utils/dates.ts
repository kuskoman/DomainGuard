const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const relativeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatDate = (date: string | Date): string => dateFormat.format(new Date(date));

export const formatRelative = (date: string | Date, now = Date.now()): string => {
  const seconds = Math.round((new Date(date).getTime() - now) / 1000);
  const distance = Math.abs(seconds);

  if (distance < MINUTE) return "just now";
  if (distance < HOUR) return relativeFormat.format(Math.trunc(seconds / MINUTE), "minute");
  if (distance < DAY) return relativeFormat.format(Math.trunc(seconds / HOUR), "hour");
  return relativeFormat.format(Math.trunc(seconds / DAY), "day");
};
