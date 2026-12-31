const required = (value: string) => !!value || "Fill in this field.";
const email = (value: string) => /.+@.+\..+/.test(value) || "Enter a valid email address.";
const domain = (value: string) =>
  /^[\p{L}0-9.-]+\.[a-zA-Z]{2,}$/u.test(value) || "Enter a valid domain name, for example example.com.";

/** Must match requirements of the backend (isNewPassword.decorator.ts) */
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

const newPassword = (value: string) => {
  if (value.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  return new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES || "This password is too long.";
};

export const rules = {
  required,
  email,
  newPassword,
  domain,
} as const;

export type Rule = (value: string) => true | string;

/** Returns the first error, or an empty string when the value is valid. */
export const validate = (value: string, fieldRules: Rule[]): string => {
  for (const rule of fieldRules) {
    const result = rule(value);
    if (result !== true) return result;
  }
  return "";
};

/** Removes protocol, path and spaces, so an address copied from a browser can be used. */
export const cleanDomainName = (value: string): string =>
  value
    .trim()
    .replace(/^[a-zA-Z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();

/** Accepts both a full hostname, and only the part before the domain. */
export const getSubdomainHostname = (value: string, domainName: string): string => {
  const hostname = cleanDomainName(value);
  return hostname.endsWith(`.${domainName}`) ? hostname : `${hostname}.${domainName}`;
};
