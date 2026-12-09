import { NextResponse, type NextRequest } from "next/server";

import { isLookupBlocked } from "@/server/code-lookup";
import { clientIpFromHeaders, consumeRateLimit } from "@/server/rate-limit";

/**
 * Postgres-backed weighted-window rate limiting on the public invitation and
 * guest link routes (plan v0.2.0). Keys are salted hashes; raw IPs are
 * never stored or logged. Runs on the Node.js runtime so it can use the
 * pg driver; all serverless instances share the same limit via Postgres.
 */
const WINDOW_SECONDS = 60;
const MAX_REQUESTS = 100;

export async function middleware(request: NextRequest) {
  const ip = clientIpFromHeaders((name) => request.headers.get(name));
  if (request.nextUrl.pathname.startsWith("/g") && (await isLookupBlocked(ip))) {
    return new NextResponse("Too many requests", {
      status: 429,
      headers: { "Retry-After": "60" },
    });
  }
  const family = request.nextUrl.pathname.startsWith("/i") ? "i" : "g";
  const { allowed, retryAfter } = await consumeRateLimit(
    `public:${family}:${ip}`,
    WINDOW_SECONDS,
    MAX_REQUESTS,
    Date.now(),
    // Read-only public views stay up if the limiter's database fails.
    { failMode: "open" },
  );
  if (!allowed) {
    return new NextResponse("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(retryAfter ?? WINDOW_SECONDS) },
    });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/i/:path*", "/g/:path*"],
  runtime: "nodejs",
};
