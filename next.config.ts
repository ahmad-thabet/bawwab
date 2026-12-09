import type { NextConfig } from "next";

/**
 * Security headers (plan v0.6.0). The Content-Security-Policy ships in
 * report-only mode first: browsers log violations to the console but block
 * nothing. Next.js needs inline scripts for hydration, so the script policy
 * allows 'unsafe-inline' until a nonce-based policy replaces it. See
 * docs/security.md.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const baseHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseHeaders },
      {
        // The editor shows /preview/* in a same-origin iframe.
        source: "/preview/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy-Report-Only",
            value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'"),
          },
        ],
      },
      {
        // Plan section 6: no referrer leakage, no indexing, no shared caching
        // of personal invite pages.
        source: "/:path(i|g)/:rest*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/g/:rest*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        // Door mode (v0.10.0): the token is in the URL, so no referrer, no
        // indexing, no caching; and it may use the camera to scan QR codes.
        source: "/door/:rest*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
