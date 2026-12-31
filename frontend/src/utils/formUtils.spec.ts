import { describe, expect, it } from "vitest";
import { cleanDomainName, getSubdomainHostname, rules, validate } from "./formUtils";

const { required, email, newPassword } = rules;

describe("Validation Utils", () => {
  describe("required", () => {
    it("returns true for non-empty values", () => {
      expect(required("some value")).toBe(true);
    });

    it("returns an error for empty values", () => {
      expect(required("")).toBe("Fill in this field.");
    });
  });

  describe("email", () => {
    it("returns true for valid email addresses", () => {
      expect(email("test@example.com")).toBe(true);
      expect(email("user.name@domain.co")).toBe(true);
    });

    it("returns an error for invalid email addresses", () => {
      expect(email("invalid-email")).toBe("Enter a valid email address.");
      expect(email("user@domain")).toBe("Enter a valid email address.");
      expect(email("@domain.com")).toBe("Enter a valid email address.");
    });
  });

  describe("newPassword", () => {
    it("returns true for passwords accepted by the backend", () => {
      expect(newPassword("12345678")).toBe(true);
      expect(newPassword("a".repeat(72))).toBe(true);
    });

    it("returns an error for too short passwords", () => {
      expect(newPassword("1234567")).toBe("Use at least 8 characters.");
    });

    it("returns an error for passwords longer than 72 bytes", () => {
      expect(newPassword("ą".repeat(37))).toBe("This password is too long.");
    });
  });

  describe("validate", () => {
    it("returns the first error", () => {
      expect(validate("", [required, email])).toBe("Fill in this field.");
      expect(validate("test", [required, email])).toBe("Enter a valid email address.");
      expect(validate("test@example.com", [required, email])).toBe("");
    });
  });

  describe("cleanDomainName", () => {
    it.each(["example.com", " Example.com ", "https://example.com", "http://example.com/path?a=1#b"])(
      "gets a domain name from '%s'",
      (value) => {
        expect(cleanDomainName(value)).toBe("example.com");
      }
    );
  });

  describe("domain", () => {
    it("returns true for valid domain names", () => {
      const validDomains = [
        "example.com",
        "sub.domain.com",
        "sub.domain.co.uk",
        "sub.domain.io",
        "domain.w1th.numb3rs.pl",
        "domain.with-dashes.pl",
        "domain.with-ś-ą-ć.pl",
      ];

      validDomains.forEach((domain) => {
        expect(rules.domain(domain)).toBe(true);
      });
    });

    it("returns an error for invalid domain names", () => {
      const invalidDomains = ["invalid domain", "invalid-domain", "ęąśźć"];

      invalidDomains.forEach((domain) => {
        expect(rules.domain(domain)).toBe("Enter a valid domain name, for example example.com.");
      });
    });
  });
});

describe("getSubdomainHostname", () => {
  it.each([
    ["api", "api.example.com"],
    ["https://API.example.com/path", "api.example.com"],
    ["a.b", "a.b.example.com"],
  ])("changes %s to %s", (value, expected) => {
    expect(getSubdomainHostname(value, "example.com")).toBe(expected);
  });
});
