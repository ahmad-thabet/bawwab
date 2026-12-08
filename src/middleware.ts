import { NextResponse, type NextRequest } from "next/server";

/**
 * Fixed-window per-IP rate limiting on /i/* and /g/* (plan section 6).
 * In-memory per serverless instance: good enough to blunt casual probing
 * and scraping; document the limitation in docs/architecture.md.
 */
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 60;
const hits = new Map<string, { count: number; resetAt: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

export function middleware(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  if (limited(ip)) {
    return new NextResponse("Too many requests", { status: 429 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/i/:path*", "/g/:path*"],
};
