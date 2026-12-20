import type { BrowserContext } from "@playwright/test";
import { require as tsxRequire } from "tsx/cjs/api";

/** Build a real session with Better Auth for a disposable local test account. */
export async function addFixtureSession(context: BrowserContext, baseURL: string | undefined, email: string, password: string) {
  const base = new URL(baseURL ?? "");
  const db = new URL(process.env.DATABASE_URL ?? "");
  const local = ["localhost", "127.0.0.1", "[::1]"];
  if (!local.includes(base.hostname) || !local.includes(db.hostname) || !email.startsWith("e2e-")) {
    throw new Error("Fixture sign-in is local-only.");
  }
  // The Playwright app uses `next start`; construct the same secure cookie in its test worker.
  const { NODE_ENV: previousNodeEnv } = process.env;
  Object.assign(process.env, { NODE_ENV: "production" });
  const { getAuth } = tsxRequire("../../src/server/auth", __filename) as typeof import("../../src/server/auth");
  const response = await getAuth().api.signInEmail({
    body: { email, password },
    headers: new Headers({ host: base.host, origin: base.origin }),
    asResponse: true,
  }).finally(() => {
    if (previousNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Object.assign(process.env, { NODE_ENV: previousNodeEnv });
  });
  if (!response.ok) throw new Error(`Fixture sign-in failed (${response.status}).`);
  const cookie = response.headers.getSetCookie().find((value) => value.split("=", 1)[0].endsWith(".session_token"));
  const pair = cookie?.split(";", 1)[0];
  if (!cookie || !pair || !cookie.startsWith("__Secure-")) throw new Error("No secure fixture session cookie.");
  const separator = pair.indexOf("=");
  await context.addCookies([{ domain: base.hostname, path: "/", name: pair.slice(0, separator), value: pair.slice(separator + 1), httpOnly: true, secure: true, sameSite: "Lax" }]);
}
