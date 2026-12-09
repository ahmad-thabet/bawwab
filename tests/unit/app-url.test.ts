import { describe, expect, it } from "vitest";

import {
  allowedAuthHosts,
  configuredAppHosts,
  isAllowedAppHost,
  isLoopbackHost,
  isVercelAppHost,
  normalizeAppHost,
  trustedOriginsForRequest,
} from "@/server/app-url";

const VERCEL_ENV = {
  APP_URL: "https://bawwab-ahmad-thabets-projects.vercel.app",
  VERCEL_PROJECT_PRODUCTION_URL: "bawwab-alpha.vercel.app",
  VERCEL_URL: "bawwab-git-main-ahmad-thabets-projects.vercel.app",
} as unknown as NodeJS.ProcessEnv;

describe("normalizeAppHost", () => {
  it("lowercases and strips a trailing dot", () => {
    expect(normalizeAppHost("Bawwab-Alpha.vercel.app.")).toBe(
      "bawwab-alpha.vercel.app",
    );
  });

  it("keeps the port", () => {
    expect(normalizeAppHost("localhost:3000")).toBe("localhost:3000");
  });

  it("rejects empty and malformed hosts", () => {
    expect(normalizeAppHost("")).toBeNull();
    expect(normalizeAppHost(null)).toBeNull();
    expect(normalizeAppHost("bad host")).toBeNull();
    expect(normalizeAppHost("..\\evil")).toBeNull();
  });
});

describe("configuredAppHosts", () => {
  it("collects hosts from full URLs and bare hosts", () => {
    expect(configuredAppHosts(VERCEL_ENV)).toEqual([
      "bawwab-ahmad-thabets-projects.vercel.app",
      "bawwab-alpha.vercel.app",
      "bawwab-git-main-ahmad-thabets-projects.vercel.app",
    ]);
  });

  it("returns an empty list when nothing is configured", () => {
    expect(configuredAppHosts({} as unknown as NodeJS.ProcessEnv)).toEqual([]);
  });
});

describe("isAllowedAppHost", () => {
  it("allows every vercel.app host (project aliases and deployment URLs)", () => {
    expect(isAllowedAppHost("bawwab-alpha.vercel.app", {} as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(
      isAllowedAppHost("bawwab-ahmad-thabets-projects.vercel.app", {} as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isAllowedAppHost("bawwab-git-feat-x.vercel.app", {} as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
  });

  it("allows operator-configured hosts", () => {
    expect(isAllowedAppHost("invites.example.com", {
      APP_URL: "https://invites.example.com",
    } as unknown as NodeJS.ProcessEnv)).toBe(true);
  });

  it("allows loopback with any port", () => {
    expect(isAllowedAppHost("localhost:3000", {} as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isAllowedAppHost("127.0.0.1:3100", {} as unknown as NodeJS.ProcessEnv)).toBe(true);
  });

  it("rejects unrelated hosts", () => {
    expect(isAllowedAppHost("evil.example.com", VERCEL_ENV)).toBe(false);
    expect(isAllowedAppHost("vercel.app.evil.com", VERCEL_ENV)).toBe(false);
    expect(isAllowedAppHost(undefined, VERCEL_ENV)).toBe(false);
  });
});

describe("allowedAuthHosts", () => {
  it("covers vercel hosts, loopback and configured hosts", () => {
    const hosts = allowedAuthHosts(VERCEL_ENV);
    expect(hosts).toContain("*.vercel.app");
    expect(hosts).toContain("localhost");
    expect(hosts).toContain("localhost:*");
    expect(hosts).toContain("bawwab-alpha.vercel.app");
    expect(hosts).toContain("bawwab-ahmad-thabets-projects.vercel.app");
  });
});

describe("isVercelAppHost / isLoopbackHost", () => {
  it("classifies hosts", () => {
    expect(isVercelAppHost("bawwab-alpha.vercel.app")).toBe(true);
    expect(isVercelAppHost("example.com")).toBe(false);
    expect(isLoopbackHost("localhost:3000")).toBe(true);
    expect(isLoopbackHost("127.0.0.1")).toBe(true);
    expect(isLoopbackHost("bawwab-alpha.vercel.app")).toBe(false);
  });
});

describe("trustedOriginsForRequest", () => {
  const req = (host: string) =>
    new Request(`https://${host}/api/auth/sign-in/email`, {
      headers: { host },
    });

  it("trusts the request host when it is an app host", async () => {
    await expect(
      trustedOriginsForRequest(req("bawwab-alpha.vercel.app")),
    ).resolves.toEqual(["https://bawwab-alpha.vercel.app"]);
  });

  it("trusts loopback over both schemes", async () => {
    await expect(
      trustedOriginsForRequest(req("localhost:3000")),
    ).resolves.toEqual(["http://localhost:3000", "https://localhost:3000"]);
  });

  it("rejects unrelated hosts without touching the database", async () => {
    // Not an app host and not in the DB: no trusted origin. (A verified
    // custom domain row would be trusted; that path has an integration
    // test. Without DATABASE_URL the DB check fails closed anyway.)
    await expect(
      trustedOriginsForRequest(req("evil.example.com")),
    ).resolves.toEqual([]);
  });

  it("returns nothing without a request", async () => {
    await expect(trustedOriginsForRequest(undefined)).resolves.toEqual([]);
  });
});
