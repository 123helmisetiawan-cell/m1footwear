import { describe, expect, it } from "vitest";
import {
  canAccessOrderResource,
  hasPermission,
  isAdminRole,
} from "@/lib/permissions";

describe("RBAC permissions", () => {
  it("membatasi CUSTOMER hanya ke izin miliknya", () => {
    expect(hasPermission("CUSTOMER", "catalog:read")).toBe(true);
    expect(hasPermission("CUSTOMER", "order:read_own")).toBe(true);
    expect(hasPermission("CUSTOMER", "order:read_all")).toBe(false);
    expect(hasPermission("CUSTOMER", "catalog:write")).toBe(false);
    expect(hasPermission("CUSTOMER", "role:manage")).toBe(false);
  });

  it("membedakan izin ADMIN dan SUPER_ADMIN", () => {
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("SUPER_ADMIN")).toBe(true);
    expect(isAdminRole("CUSTOMER")).toBe(false);

    expect(hasPermission("ADMIN", "catalog:write")).toBe(true);
    expect(hasPermission("ADMIN", "role:manage")).toBe(false);
    expect(hasPermission("ADMIN", "payment:refund")).toBe(false);

    expect(hasPermission("SUPER_ADMIN", "role:manage")).toBe(true);
    expect(hasPermission("SUPER_ADMIN", "payment:refund")).toBe(true);
  });

  it("mencegah akses pesanan lintas pengguna (IDOR)", () => {
    expect(
      canAccessOrderResource({
        actorUserId: "user-a",
        actorRole: "CUSTOMER",
        orderUserId: "user-b",
      })
    ).toBe(false);

    expect(
      canAccessOrderResource({
        actorUserId: "user-a",
        actorRole: "CUSTOMER",
        orderUserId: "user-a",
      })
    ).toBe(true);

    expect(
      canAccessOrderResource({
        actorUserId: "admin-1",
        actorRole: "ADMIN",
        orderUserId: "user-b",
      })
    ).toBe(true);

    expect(
      canAccessOrderResource({
        actorUserId: null,
        actorRole: null,
        orderUserId: null,
        validGuestToken: true,
      })
    ).toBe(true);

    expect(
      canAccessOrderResource({
        actorUserId: null,
        actorRole: null,
        orderUserId: null,
        validGuestToken: false,
      })
    ).toBe(false);
  });
});
