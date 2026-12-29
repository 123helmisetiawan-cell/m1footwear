import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/security";

export const GUEST_CART_COOKIE_NAME = "m1_cart_token";
const GUEST_CART_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 hari

function getTokenSecret(): string {
  const env = getServerEnv();
  return env.TOKEN_HASH_SECRET ?? env.BETTER_AUTH_SECRET ?? "";
}

export async function readGuestCartTokenHash(): Promise<string | null> {
  const secret = getTokenSecret();
  if (!secret || secret.length < 16) return null;

  const store = await cookies();
  const raw = store.get(GUEST_CART_COOKIE_NAME)?.value;
  if (!raw) return null;

  return hashOpaqueToken(raw, secret);
}

export async function getOrCreateGuestCartTokenHash(): Promise<{
  tokenHash: string;
  created: boolean;
}> {
  const secret = getTokenSecret();
  if (!secret || secret.length < 16) {
    throw new Error(
      "TOKEN_HASH_SECRET atau BETTER_AUTH_SECRET (min 16 karakter) wajib diisi."
    );
  }

  const store = await cookies();
  const existing = store.get(GUEST_CART_COOKIE_NAME)?.value;
  if (existing) {
    return { tokenHash: hashOpaqueToken(existing, secret), created: false };
  }

  const raw = generateOpaqueToken(32);
  store.set(GUEST_CART_COOKIE_NAME, raw, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_CART_MAX_AGE_SECONDS,
  });

  return { tokenHash: hashOpaqueToken(raw, secret), created: true };
}

export async function clearGuestCartCookie(): Promise<void> {
  const store = await cookies();
  store.delete(GUEST_CART_COOKIE_NAME);
}
