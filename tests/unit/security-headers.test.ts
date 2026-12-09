import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

type Rule = { source: string; headers: { key: string; value: string }[] };

async function rules(): Promise<Rule[]> {
  return (await nextConfig.headers!()) as Rule[];
}

const headersFor = (all: Rule[], source: string) =>
  Object.fromEntries(
    all.filter((r) => r.source === source).flatMap((r) => r.headers).map((h) => [h.key, h.value]),
  );

describe("security headers", () => {
  it("sets the baseline headers on every route", async () => {
    const h = headersFor(await rules(), "/:path*");
    expect(h["Strict-Transport-Security"]).toMatch(/max-age=\d+/);
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBeTruthy();
    expect(h["Permissions-Policy"]).toContain("camera=()");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Content-Security-Policy-Report-Only"]).toContain("frame-ancestors 'none'");
  });

  it("keeps CSP report-only (not enforced) in this release", async () => {
    const h = headersFor(await rules(), "/:path*");
    expect(h["Content-Security-Policy"]).toBeUndefined();
  });

  it("makes guest pages no-referrer and no-store", async () => {
    const all = await rules();
    expect(headersFor(all, "/:path(i|g)/:rest*")["Referrer-Policy"]).toBe("no-referrer");
    expect(headersFor(all, "/g/:rest*")["Cache-Control"]).toBe("private, no-store");
  });

  it("lets the editor frame its own preview only", async () => {
    const h = headersFor(await rules(), "/preview/:path*");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
  });
});
