import { describe, expect, it } from "vitest";
import {
  byExpirationDate,
  formatDaysLeft,
  formatPendingCheck,
  getDaysLeft,
  getExpiryStatus,
  getScalePosition,
} from "./expiry";

describe("Expiry Utils", () => {
  it("counts full days left", () => {
    const now = new Date("2025-01-01T12:00:00Z").getTime();
    expect(getDaysLeft("2025-01-03T11:00:00Z", now)).toBe(1);
    expect(getDaysLeft("2025-01-01T13:00:00Z", now)).toBe(0);
    expect(getDaysLeft("2025-01-01T11:00:00Z", now)).toBe(-1);
    expect(getDaysLeft(null, now)).toBeNull();
  });

  it.each([
    [null, "unknown", "Unknown"],
    [-1, "expired", "Expired"],
    [0, "critical", "Today"],
    [1, "critical", "1 day"],
    [6, "critical", "6 days"],
    [7, "soon", "7 days"],
    [29, "soon", "29 days"],
    [30, "ok", "30 days"],
  ])("describes %s days left as %s", (daysLeft, status, label) => {
    expect(getExpiryStatus(daysLeft)).toBe(status);
    expect(formatDaysLeft(daysLeft)).toBe(label);
  });

  it("does not pretend that a failed check is still running", () => {
    const createdAt = "2025-01-01T12:00:00Z";
    const now = new Date(createdAt).getTime();
    expect(formatPendingCheck(createdAt, now + 1000)).toBe("Checking…");
    expect(formatPendingCheck(createdAt, now + 60_000)).toBe("Could not be checked yet");
  });

  it("keeps positions within the scale", () => {
    expect(getScalePosition(-10)).toBe(0);
    expect(getScalePosition(365)).toBe(100);
    expect(getScalePosition(1000)).toBe(100);
    expect(getScalePosition(7)).toBeGreaterThan((7 / 365) * 100);
  });

  it("sorts by the nearest expiration, with unknown dates at the end", () => {
    const dates = [null, "2030-01-01T00:00:00Z", "2025-01-01T00:00:00Z", null, "2027-01-01T00:00:00Z"];
    const sorted = dates.map((expirationDate) => ({ expirationDate })).sort(byExpirationDate);
    expect(sorted.map(({ expirationDate }) => expirationDate?.slice(0, 4))).toEqual([
      "2025",
      "2027",
      "2030",
      undefined,
      undefined,
    ]);
  });
});
