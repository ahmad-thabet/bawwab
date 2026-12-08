import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { getDb, schema } from "./db";
import { hashPassword, verifyPassword } from "./password";

function createAuth() {
  return betterAuth({
    appName: "Bawwab",
    secret: process.env.AUTH_SECRET,
    baseURL: process.env.APP_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      // Self-signup is disabled in the MVP: clients are admin-created
      // and the first admin comes from /setup (plan section 2).
      disableSignUp: true,
      password: { hash: hashPassword, verify: verifyPassword },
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
      storage: "database",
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
