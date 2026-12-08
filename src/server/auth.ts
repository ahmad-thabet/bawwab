import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { getDb, schema } from "./db";
import { isEmailConfigured, sendEmail } from "./email";
import { hashPassword, verifyPassword } from "./password";
import { authRateLimitStorage } from "./rate-limit";

function createAuth() {
  return betterAuth({
    appName: "Bawwab",
    secret: process.env.AUTH_SECRET,
    baseURL: process.env.APP_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      // Self-signup is disabled at the auth layer: signups go through
      // the gated signup service (plan v0.3.0).
      disableSignUp: true,
      // Verification can only be required when the operator configured
      // email (plan v0.2.0 adapter is off by default).
      requireEmailVerification: isEmailConfigured(),
      password: { hash: hashPassword, verify: verifyPassword },
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Verify your Bawwab email",
          text: `Confirm your email by opening this link:\n\n${url}\n\nIf you did not create an account, you can ignore this message.`,
        });
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          defaultValue: "client",
          input: false,
        },
        locale: {
          type: "string",
          required: true,
          defaultValue: "en",
          input: false,
        },
        disabled: {
          type: "boolean",
          required: true,
          defaultValue: false,
          input: false,
        },
      },
    },
    rateLimit: {
      enabled: true,
      // Custom Postgres storage that hashes every key (HMAC with
      // AUTH_SECRET): the built-in database storage would persist the
      // raw client IP, which the privacy rules forbid.
      customStorage: authRateLimitStorage,
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

let cached: Auth | null = null;

/** Lazy singleton: importing this module never touches env or the DB. */
export function getAuth(): Auth {
  cached ??= createAuth();
  return cached;
}
