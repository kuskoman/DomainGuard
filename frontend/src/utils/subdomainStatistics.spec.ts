import { describe, expect, it } from "vitest";
import { getSubdomainStatistics } from "./subdomainStatistics";

const DAY = 24 * 60 * 60 * 1000;
const create = (days: number | null, isChecked = true) => ({
  expirationDate: days === null ? null : new Date(Date.now() + days * DAY).toISOString(),
  lastCheckedAt: isChecked ? new Date().toISOString() : null,
});
const getCounts = (...hostnames: ReturnType<typeof create>[]) =>
  Object.fromEntries(getSubdomainStatistics(hostnames).map(({ status, count }) => [status, count]));

describe("getSubdomainStatistics", () => {
  it("counts hostnames in every state", () => {
    expect(getCounts(create(90), create(31), create(20), create(2), create(-1), create(null))).toEqual({
      valid: 2,
      soon: 2,
      expired: 1,
      none: 1,
    });
  });

  it("includes waiting hostnames only when there are any", () => {
    expect(getCounts()).not.toHaveProperty("pending");
    expect(getCounts(create(null, false))).toMatchObject({ pending: 1, none: 0 });
  });
});
