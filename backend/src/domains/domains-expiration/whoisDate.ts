/** Names used by different registries, without spaces and punctuation. The first one found is used. */
const EXPIRATION_KEYS = [
  'registryexpirydate',
  'registrarregistrationexpirationdate',
  'registrationexpirationdate',
  'domainexpirationdate',
  'expirationdate',
  'expirationtime',
  'expirydate',
  'expiredate',
  'expiretime',
  'expireson',
  'expires',
  'expire',
  'expiry',
  'paidtill',
  'paiduntil',
  'validuntil',
  // .pl: "option expiration date" concerns a reservation made by someone else, and not the domain
  'renewaldate',
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const TIME = String.raw`(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?)?`;

const YEAR_FIRST = new RegExp(String.raw`^(\d{4})[-./]\s*(\d{1,2}|[a-z]{3})[-./]\s*(\d{1,2})\.?${TIME}`, 'i');
const DAY_FIRST = new RegExp(String.raw`^(\d{1,2})[-./\s]\s*(\d{1,2}|[a-z]{3})[a-z]*[-./\s]\s*(\d{4})${TIME}`, 'i');
const COMPACT = /^(\d{4})(\d{2})(\d{2})(?!\d)/;

const getMonth = (value: string) => (/^\d/.test(value) ? +value - 1 : MONTHS.indexOf(value.toLowerCase()));

const getOffsetInMinutes = (offset?: string) => {
  if (!offset || offset.toUpperCase() === 'Z') return 0;
  const [, sign, hours, minutes = '0'] = offset.match(/([+-])(\d{2}):?(\d{2})?/) as RegExpMatchArray;
  return (sign === '-' ? -1 : 1) * (+hours * 60 + +minutes);
};

const createDate = (year: string, monthValue: string, day: string, time: (string | undefined)[] = []) => {
  const month = getMonth(monthValue);
  const [hours = '0', minutes = '0', seconds = '0', offset] = time;
  const date = new Date(Date.UTC(+year, month, +day, +hours, +minutes, +seconds));
  // values like 31.02 are moved to the next month by Date
  if (month < 0 || date.getUTCMonth() !== month || date.getUTCDate() !== +day) return null;

  return new Date(date.getTime() - getOffsetInMinutes(offset) * 60 * 1000);
};

/** Parses formats used by registries. Dates without a time zone are treated as UTC. */
export const parseWhoisDate = (value: string): Date | null => {
  const text = value.trim();

  const yearFirst = text.match(YEAR_FIRST);
  if (yearFirst) return createDate(yearFirst[1], yearFirst[2], yearFirst[3], yearFirst.slice(4));

  const dayFirst = text.match(DAY_FIRST);
  if (dayFirst) return createDate(dayFirst[3], dayFirst[2], dayFirst[1], dayFirst.slice(4));

  const compact = text.match(COMPACT);
  if (compact) return createDate(compact[1], compact[2], compact[3]);

  const date = new Date(text);
  return isNaN(date.getTime()) ? null : date;
};

const toMap = (whoisData: object) =>
  new Map(Object.entries(whoisData).map(([key, value]) => [key.toLowerCase().replace(/[^a-z]/g, ''), value]));

const findDate = (whoisData: object, keys: string[]): Date | null => {
  const values = toMap(whoisData);
  for (const key of keys) {
    const value = values.get(key);
    const date = typeof value === 'string' ? parseWhoisDate(value) : null;
    if (date) return date;
  }
  return null;
};

export const findExpirationDate = (whoisData: object) => findDate(whoisData, EXPIRATION_KEYS);
export const findRenewalDate = (whoisData: object) => findDate(whoisData, ['renewaldate']);
