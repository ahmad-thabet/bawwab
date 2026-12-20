import { randomUUID } from "node:crypto";

import { and, desc, eq } from "drizzle-orm";

import { validateContent } from "@/templates/content-schema";
import { isValidTimeZone } from "@/lib/ics";
import { checkMessageTemplate } from "@/lib/share";
import { getTemplate } from "@/templates";
import type { EventContent } from "@/templates/types";

import { getDb, schema, type Db } from "../db";
import { newSlug } from "../slug";
import { isTemplateEnabled } from "./admin";
import { assertWithinLimit, templateAllowed, withPackageWrite } from "./packages";

export type EventRow = typeof schema.event.$inferSelect;

export type ServiceError =
  | "not_found"
  | "forbidden"
  | "unknown_template"
  | "invalid_content"
  | "invalid_message"
  | "no_subscription"
  | "limit_exceeded"
  | "template_not_allowed"
  | "template_disabled";

export type EventResult =
  | { ok: true; event: EventRow }
  | { ok: false; error: ServiceError };

/** Every query is scoped by owner (plan section 8). */
export async function listEvents(ownerId: string): Promise<EventRow[]> {
  return getDb()
    .select()
    .from(schema.event)
    .where(eq(schema.event.ownerId, ownerId))
    .orderBy(desc(schema.event.createdAt));
}

export async function getEvent(
  id: string,
  ownerId: string,
  db: Pick<Db, "select"> = getDb(),
): Promise<EventRow | null> {
  const rows = await db
    .select()
    .from(schema.event)
    .where(and(eq(schema.event.id, id), eq(schema.event.ownerId, ownerId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function createEvent(input: {
  ownerId: string;
  templateKey: string;
  title: string;
  locale: string;
}): Promise<EventResult> {
  const template = getTemplate(input.templateKey);
  if (!template) return { ok: false, error: "unknown_template" };
  return withPackageWrite(input.ownerId, async (db): Promise<EventResult> => {
    // Package enforcement (plan M8): event limit first (an expired
    // package reports no_subscription), then the template allow-list.
    const within = await assertWithinLimit(input.ownerId, "create_event", 1, undefined, db);
    if (!within.ok) return { ok: false, error: within.error };
    if (!(await templateAllowed(input.ownerId, input.templateKey, db))) {
      return { ok: false, error: "template_not_allowed" };
    }
    if (!(await isTemplateEnabled(input.templateKey, db))) {
      return { ok: false, error: "template_disabled" };
    }
    const defaults: EventContent = {};
    for (const field of template.manifest.fields) {
      if (field.default !== undefined) defaults[field.id] = field.default;
    }
    const rows = await db
      .insert(schema.event)
      .values({
        id: randomUUID(),
        ownerId: input.ownerId,
        templateKey: input.templateKey,
        title: input.title.trim() || "Untitled event",
        content: JSON.stringify(defaults),
        locale: input.locale,
        slug: newSlug(),
        status: "draft",
      })
      .returning();
    return { ok: true, event: rows[0] };
  });
}

export async function updateEvent(input: {
  id: string;
  ownerId: string;
  title?: string;
  locale?: string;
  content?: unknown;
  rsvpEnabled?: boolean;
  rsvpDeadline?: Date | null;
  maxPartySize?: number | null;
  timeZone?: string | null;
  messageEn?: string | null;
  messageAr?: string | null;
}): Promise<EventResult> {
  const existing = await getEvent(input.id, input.ownerId);
  if (!existing) return { ok: false, error: "not_found" };
  const template = getTemplate(existing.templateKey);
  if (!template) return { ok: false, error: "unknown_template" };
  let content = existing.content;
  if (input.content !== undefined) {
    try {
      // Content is validated against the manifest on every save (plan section 5).
      content = JSON.stringify(validateContent(template.manifest, input.content));
    } catch {
      return { ok: false, error: "invalid_content" };
    }
  }
  if (input.timeZone && !isValidTimeZone(input.timeZone)) {
    return { ok: false, error: "invalid_content" };
  }
  for (const m of [input.messageEn, input.messageAr]) {
    if (m && m.trim() && checkMessageTemplate(m) !== "ok") {
      return { ok: false, error: "invalid_message" };
    }
  }
  const rows = await getDb()
    .update(schema.event)
    .set({
      messageEn: input.messageEn === undefined ? existing.messageEn : input.messageEn?.trim() || null,
      messageAr: input.messageAr === undefined ? existing.messageAr : input.messageAr?.trim() || null,
      timeZone: input.timeZone === undefined ? existing.timeZone : input.timeZone || null,
      title: input.title?.trim() || existing.title,
      locale: input.locale ?? existing.locale,
      content,
      rsvpEnabled: input.rsvpEnabled ?? existing.rsvpEnabled,
      rsvpDeadline:
        input.rsvpDeadline === undefined
          ? existing.rsvpDeadline
          : input.rsvpDeadline,
      maxPartySize:
        input.maxPartySize === undefined
          ? existing.maxPartySize
          : input.maxPartySize,
      updatedAt: new Date(),
    })
    .where(eq(schema.event.id, existing.id))
    .returning();
  return { ok: true, event: rows[0] };
}

export async function deleteEvent(
  id: string,
  ownerId: string,
): Promise<boolean> {
  const existing = await getEvent(id, ownerId);
  if (!existing) return false;
  await getDb().delete(schema.event).where(eq(schema.event.id, existing.id));
  return true;
}
