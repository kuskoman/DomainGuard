import { describe, expect, it } from "vitest";
import { formatDate, formatRelative } from "./dates";

describe("Dates Utils", () => {
  const now = new Date("2025-01-10T12:00:00Z").getTime();

  it.each([
    ["2025-01-10T11:59:30Z", "just now"],
    ["2025-01-10T11:55:00Z", "5 minutes ago"],
    ["2025-01-10T09:00:00Z", "3 hours ago"],
    ["2025-01-09T11:00:00Z", "yesterday"],
    ["2025-01-05T12:00:00Z", "5 days ago"],
  ])("formats %s as %s", (date, expected) => {
    expect(formatRelative(date, now)).toBe(expected);
  });

  it("formats a date", () => {
    expect(formatDate("2025-01-10T12:00:00Z")).toBe("10 Jan 2025");
  });
});
