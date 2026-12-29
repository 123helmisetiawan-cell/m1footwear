import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { nextCookies } from "better-auth/next-js";
import { getServerEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import {
  buildPasswordResetEmail,
  sendTransactionalEmail,
} from "@/modules/notifications/resend";

function createAuthInstance() {
  const env = getServerEnv();

  if (!env.BETTER_AUTH_SECRET) {
    throw new Error(
      "BETTER_AUTH_SECRET belum dikonfigurasi (minimal 32 karakter)."
    );
  }

  const baseURL = env.BETTER_AUTH_URL ?? env.APP_URL;

  return betterAuth({
    appName: "M1 Footwear",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    database: prismaAdapter(getPrisma(), {
      provider: "mysql",
    }),
    emailAndPassword: {
      enabled: true,
      autoSignIn: false,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      async sendResetPassword({ user, url }) {
        const email = buildPasswordResetEmail({
          recipientName: user.name || "Pelanggan M1",
          resetUrl: url,
        });
        await sendTransactionalEmail({
          to: user.email,
          subject: email.subject,
          html: email.html,
          text: email.text,
        });
      },
    },
    user: {
      additionalFields: {
        roleKey: {
          type: "string",
          defaultValue: "CUSTOMER",
          input: false, // Mencegah eskalasi hak akses dari client
        },
        phone: {
          type: "string",
          required: false,
          input: true,
        },
        marketingConsent: {
          type: "boolean",
          defaultValue: false,
          input: true,
        },
        analyticsConsent: {
          type: "boolean",
          defaultValue: false,
          input: true,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 hari
      updateAge: 60 * 60 * 24, // refresh tiap 1 hari
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
      },
    },
    trustedOrigins: [baseURL, env.APP_URL],
    plugins: [nextCookies()],
  });
}

export type AuthInstance = ReturnType<typeof createAuthInstance>;

const globalForAuth = globalThis as unknown as {
  betterAuthInstance?: AuthInstance;
};

/**
 * Lazy singleton agar build statis tetap lulus tanpa secret produksi.
 */
export function getAuth(): AuthInstance {
  if (!globalForAuth.betterAuthInstance) {
    globalForAuth.betterAuthInstance = createAuthInstance();
  }
  return globalForAuth.betterAuthInstance;
}
