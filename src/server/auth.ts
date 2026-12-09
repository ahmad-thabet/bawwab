import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { twoFactor } from "better-auth/plugins";

import { allowedAuthHosts, trustedOriginsForRequest } from "./app-url";
import { getDb, schema } from "./db";
import { isEmailConfigured, sendEmail } from "./email";
import { hashPassword, verifyPassword } from "./password";
import { authRateLimitStorage } from "./rate-limit";

function createAuth() {
  return betterAuth({
    appName: "Bawwab",
    secret: process.env.AUTH_SECRET,
    // Multi-domain (plan v0.4.1): resolve the base URL from the request
    // host so login works on every domain of the Vercel project, not only
    // the one APP_URL names. The host is checked against an allow-list
    // (the project's *.vercel.app domains, hosts the operator configured
    // through env, loopback in dev); APP_URL remains as the fallback for
    // requests without a host (direct API calls, non-Vercel deploys).
    baseURL: {
      allowedHosts: allowedAuthHosts(),
      protocol: "auto",
      fallback: process.env.APP_URL ?? "http://localhost:3000",
    },
    // Trusted origins follow the same rule: the request's own host when
    // it is an allowed app host or a verified custom domain, plus the
    // origins better-auth derives from the allow-list above.
    trustedOrigins: trustedOriginsForRequest,
    advanced: {
      // Session cookie: HttpOnly, SameSite=Lax, and Secure in production
      // (plan v0.6.0).
      useSecureCookies: process.env.NODE_ENV === "production",
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      // Keep the origin check on in every environment (better-auth skips
      // it under NODE_ENV=test, which would hide a regression here).
      disableOriginCheck: false,
    },
    // Optional TOTP for admins (v0.12.0). Nothing changes for an account until it enables it.
    plugins: [twoFactor({ issuer: "Bawwab" })],
    databaseHooks: {
      session: {
        create: {
          // A disabled account can never start a session. The login
          // response is the same generic failure as a wrong password.
          before: async (session) => {
            const rows = await getDb()
              .select({ disabled: schema.user.disabled })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId))
              .limit(1);
            return rows[0]?.disabled ? false : { data: session };
          },
        },
      },
    },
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
        mustChangePassword: {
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
