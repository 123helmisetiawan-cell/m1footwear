export const ROLE_KEYS = ["CUSTOMER", "ADMIN", "SUPER_ADMIN"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const PERMISSIONS = [
  "catalog:read",
  "catalog:write",
  "inventory:read",
  "inventory:adjust",
  "order:read_own",
  "order:read_all",
  "order:update_status",
  "payment:read_all",
  "payment:refund",
  "shipment:manage",
  "voucher:manage",
  "customer:read",
  "customer:manage",
  "review:moderate",
  "return:manage",
  "report:read",
  "report:export",
  "audit:read",
  "role:manage",
  "system:configure",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSION_MATRIX: Record<RoleKey, readonly PermissionKey[]> = {
  CUSTOMER: ["catalog:read", "order:read_own"],
  ADMIN: [
    "catalog:read",
    "catalog:write",
    "inventory:read",
    "inventory:adjust",
    "order:read_own",
    "order:read_all",
    "order:update_status",
    "payment:read_all",
    "shipment:manage",
    "voucher:manage",
    "customer:read",
    "review:moderate",
    "return:manage",
    "report:read",
    "report:export",
    "audit:read",
  ],
  SUPER_ADMIN: PERMISSIONS,
};

export function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

export function hasPermission(roleKey: string | null | undefined, permission: PermissionKey): boolean {
  if (!roleKey || !isRoleKey(roleKey)) {
    return false;
  }
  return ROLE_PERMISSION_MATRIX[roleKey].includes(permission);
}

export function isAdminRole(roleKey: string | null | undefined): boolean {
  return roleKey === "ADMIN" || roleKey === "SUPER_ADMIN";
}

export function canAccessOrderResource(input: {
  actorUserId?: string | null;
  actorRole?: string | null;
  orderUserId?: string | null;
  validGuestToken?: boolean;
}): boolean {
  if (input.validGuestToken) {
    return true;
  }
  if (!input.actorUserId) {
    return false;
  }
  if (hasPermission(input.actorRole, "order:read_all")) {
    return true;
  }
  return Boolean(input.orderUserId && input.actorUserId === input.orderUserId);
}
