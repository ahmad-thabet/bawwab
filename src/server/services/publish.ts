import { eq } from "drizzle-orm";

import { getTemplate } from "@/templates";
import { validateContent } from "@/templates/content-schema";
import type { EventContent } from "@/templates/types";

import { getDb, schema } from "../db";
import { getEvent, type EventRow } from "./events";

export type PublishResult =
  | { ok: true; event: EventRow }
  | { ok: false; error: "not_found" | "invalid_content" };

export async function publishEvent(
  id: string,
  ownerId: string,
): Promise<PublishResult> {
  const existing = await getEvent(id, ownerId);
  if (!existing) return { ok: false, error: "not_found" };
  const template = getTemplate(existing.templateKey);
  if (!template) return { ok: false, error: "invalid_content" };
  try {
    // Re-validate before publishing; required fields must be present.
    validateContent(template.manifest, JSON.parse(existing.content));
  } catch {
    return { ok: false, error: "invalid_content" };
  }
  const rows = await getDb()
    .update(schema.event)
    .set({ status: "published", updatedAt: new Date() })
    .where(eq(schema.event.id, existing.id))
    .returning();
  return { ok: true, event: rows[0] };
}

export async function unpublishEvent(
  id: string,
  ownerId: string,
): Promise<PublishResult> {
  const existing = await getEvent(id, ownerId);
  if (!existing) return { ok: false, error: "not_found" };
  const rows = await getDb()
    .update(schema.event)
    .set({ status: "draft", updatedAt: new Date() })
    .where(eq(schema.event.id, existing.id))
    .returning();
  return { ok: true, event: rows[0] };
}

export type PublicInvitation = {
  event: EventRow;
  templateKey: string;
  content: EventContent;
};

/**
 * Public resolution for /i/{slug}: only published events are visible;
 * anything else is indistinguishable from a wrong slug (plan section 6).
 */
export async function getPublishedBySlug(
  slug: string,
): Promise<PublicInvitation | null> {
  const rows = await getDb()
    .select()
    .from(schema.event)
    .where(eq(schema.event.slug, slug))
    .limit(1);
  const event = rows[0];
  if (!event || event.status !== "published") return null;
  const template = getTemplate(event.templateKey);
  if (!template) return null;
  try {
    const content = validateContent(
      template.manifest,
      JSON.parse(event.content),
    );
    return { event, templateKey: template.manifest.key, content };
  } catch {
    return null;
  }
}
