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
        minPasswordLength: 8,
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
      expiresIn: 30 * 60, // 30 menit idle timeout (otomatis berakhir jika tidak beraktivitas)
      updateAge: 5 * 60, // refresh tiap 5 menit saat masih beraktivitas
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
    trustedOrigins: [
      baseURL,
      env.APP_URL,
      "http://192.168.18.127:3000",
      "http://localhost:3000",
      // Izinkan akses dari jaringan lokal (dev/mobile testing)
      ...(env.NODE_ENV === "development" ? ["*"] : []),
    ].filter(Boolean),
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
