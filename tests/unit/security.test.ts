import { describe, expect, it } from "vitest";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  normalizeEmail,
  timingSafeEqualString,
  verifyCronAuthorization,
} from "@/lib/security";

describe("security helpers", () => {
  it("membandingkan secret secara aman", () => {
    expect(timingSafeEqualString("secret-abc", "secret-abc")).toBe(true);
    expect(timingSafeEqualString("secret-abc", "secret-xyz")).toBe(false);
    expect(timingSafeEqualString("short", "longer-string")).toBe(false);
  });

  it("menghasilkan token acak unik dan hash deterministik", () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const secret = "s".repeat(24);
    const h1 = hashOpaqueToken(t1, secret);
    const h2 = hashOpaqueToken(t1, secret);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(t1);
  });

  it("memverifikasi Authorization Bearer CRON_SECRET", () => {
    const secret = "cron-secret-value-123456";
    expect(verifyCronAuthorization(`Bearer ${secret}`, secret)).toBe(true);
    expect(verifyCronAuthorization(`Bearer salah-123456789012`, secret)).toBe(false);
    expect(verifyCronAuthorization(secret, secret)).toBe(false);
    expect(verifyCronAuthorization(null, secret)).toBe(false);
    expect(verifyCronAuthorization(`Bearer short`, "short")).toBe(false);
  });

  it("menormalisasi email", () => {
    expect(normalizeEmail("  User@M1Footwear.ID  ")).toBe("user@m1footwear.id");
  });
});
