import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import {
  hasPermission,
  isRoleKey,
  type PermissionKey,
  type RoleKey,
} from "@/lib/permissions";

export class AuthError extends Error {
  readonly statusCode: 401 | 403;

  constructor(message: string, statusCode: 401 | 403) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

export interface AuthenticatedActor {
  userId: string;
  email: string;
  name: string;
  roleKey: RoleKey;
  permissions: Set<PermissionKey>;
}

/**
 * Mengambil sesi aktif dari server lalu memverifikasi role & permission
 * langsung terhadap database (tidak pernah mempercayai claim dari client).
 */
export async function getAuthenticatedActor(): Promise<AuthenticatedActor | null> {
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return null;
  }

  const dbUser = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      roleKey: true,
      banned: true,
      deletedAt: true,
      role: {
        select: {
          key: true,
          permissions: {
            select: {
              permission: {
                select: { key: true },
              },
            },
          },
        },
      },
    },
  });

  if (!dbUser || dbUser.banned || dbUser.deletedAt) {
    return null;
  }

  const resolvedRole: RoleKey =
    dbUser.role?.key && isRoleKey(dbUser.role.key)
      ? dbUser.role.key
      : isRoleKey(dbUser.roleKey)
        ? dbUser.roleKey
        : "CUSTOMER";

  const permissions = new Set<PermissionKey>();
  if (dbUser.role?.permissions) {
    for (const entry of dbUser.role.permissions) {
      permissions.add(entry.permission.key as PermissionKey);
    }
  }

  return {
    userId: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    roleKey: resolvedRole,
    permissions,
  };
}

export async function requireSession(): Promise<AuthenticatedActor> {
  const actor = await getAuthenticatedActor();
  if (!actor) {
    throw new AuthError("Autentikasi diperlukan.", 401);
  }
  return actor;
}

export async function requirePermission(permission: PermissionKey): Promise<AuthenticatedActor> {
  const actor = await requireSession();
  const allowed =
    actor.permissions.has(permission) || hasPermission(actor.roleKey, permission);

  if (!allowed) {
    throw new AuthError("Anda tidak memiliki izin untuk aksi ini.", 403);
  }
  return actor;
}
