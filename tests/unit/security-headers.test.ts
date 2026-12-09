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
    expect(h["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
  });

  it("enforces the CSP (no longer report-only)", async () => {
    const h = headersFor(await rules(), "/:path*");
    expect(h["Content-Security-Policy-Report-Only"]).toBeUndefined();
    expect(h["Content-Security-Policy"]).toContain("object-src 'none'");
  });

  it("makes guest pages no-referrer and no-store", async () => {
    const all = await rules();
    expect(headersFor(all, "/:path(i|g)/:rest*")["Referrer-Policy"]).toBe("no-referrer");
    expect(headersFor(all, "/g/:rest*")["Cache-Control"]).toBe("private, no-store");
  });

  it("keeps the door link out of referrers, indexes and caches, and allows the camera there only", async () => {
    const all = await rules();
    const h = headersFor(all, "/door/:rest*");
    expect(h["Referrer-Policy"]).toBe("no-referrer");
    expect(h["X-Robots-Tag"]).toContain("noindex");
    expect(h["Cache-Control"]).toBe("private, no-store");
    expect(h["Permissions-Policy"]).toContain("camera=(self)");
    expect(headersFor(all, "/:path*")["Permissions-Policy"]).toContain("camera=()");
  });

  it("lets the editor frame its own preview only", async () => {
    const h = headersFor(await rules(), "/preview/:path*");
    expect(h["X-Frame-Options"]).toBe("SAMEORIGIN");
  });
});
