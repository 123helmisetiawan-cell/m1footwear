import { getAuthenticatedActor } from "@/lib/auth-guards";
import {
  getOrCreateGuestCartTokenHash,
  readGuestCartTokenHash,
} from "@/lib/cookies";
import type { CartOwner } from "@/modules/cart/service";

export async function resolveCartOwner(options: {
  createGuestCookieIfMissing?: boolean;
}): Promise<{ owner: CartOwner | null; userId: string | null }> {
  const actor = await getAuthenticatedActor().catch(() => null);
  if (actor) {
    return {
      owner: { userId: actor.userId },
      userId: actor.userId,
    };
  }

  if (options.createGuestCookieIfMissing) {
    const { tokenHash } = await getOrCreateGuestCartTokenHash();
    return {
      owner: { sessionTokenHash: tokenHash },
      userId: null,
    };
  }

  const existingHash = await readGuestCartTokenHash();
  if (!existingHash) {
    return { owner: null, userId: null };
  }

  return {
    owner: { sessionTokenHash: existingHash },
    userId: null,
  };
}
