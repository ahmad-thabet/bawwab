import { timingSafeEqual } from "node:crypto";

import { requestAppUrl } from "@/server/app-url";
import { runReminders } from "@/server/services/mail";

export const dynamic = "force-dynamic";

function authorized(header: string | null, secret: string): boolean {
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily reminder run (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`).
 * Off until CRON_SECRET is set: without it the route answers 404.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Not found", { status: 404 });
  if (!authorized(request.headers.get("authorization"), secret)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await runReminders(await requestAppUrl());
  return Response.json(result);
}
