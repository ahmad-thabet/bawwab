import { randomUUID } from "node:crypto";

import { and, eq, sum } from "drizzle-orm";

import { getDb, schema } from "../db";
import { getEffectivePackage, isAdminUser } from "./packages";
import { getBlobStore, type BlobStore } from "../uploads/store";

/**
 * Image uploads with package limits (plan v0.2.0). Type and size are
 * validated server-side; the package's uploads flag and storage-bytes
 * limit are enforced on every upload. Tests inject a fake blob store.
 */

/**
 * Checks the file's first bytes against the declared type, so a script or HTML
 * file cannot be stored by calling it image/png. SVG is not allowed at all.
 */
export function matchesImageSignature(data: Uint8Array, mime: string): boolean {
  const starts = (...sig: number[]) => sig.every((b, i) => data[i] === b);
  switch (mime) {
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "image/gif":
      return starts(0x47, 0x49, 0x46, 0x38);
    case "image/webp":
      return starts(0x52, 0x49, 0x46, 0x46) && data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50;
    default:
      return false;
  }
}

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Hard per-file cap, independent of the package storage budget. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type Upload = typeof schema.upload.$inferSelect;

export type UploadResult =
  | { ok: true; upload: Upload }
  | {
      ok: false;
      error:
        | "not_found"
        | "feature_off"
        | "store_unavailable"
        | "invalid_type"
        | "file_too_large"
        | "limit_exceeded";
      message: string;
    };

export async function uploadImage(
  userId: string,
  eventId: string,
  file: { data: Uint8Array; mime: string },
  store?: BlobStore,
): Promise<UploadResult> {
  const db = getDb();
  const events = await db
    .select({ id: schema.event.id })
    .from(schema.event)
    .where(and(eq(schema.event.id, eventId), eq(schema.event.ownerId, userId)))
    .limit(1);
  if (events.length === 0) {
    return { ok: false, error: "not_found", message: "Event not found." };
  }

  const admin = await isAdminUser(userId);
  const effective = admin ? null : await getEffectivePackage(userId);
  if (!admin && (!effective || !effective.pkg.uploads)) {
    return {
      ok: false,
      error: "feature_off",
      message: "Your package does not include image uploads.",
    };
  }

  const ext = ALLOWED_IMAGE_TYPES[file.mime];
  if (!ext) {
    return {
      ok: false,
      error: "invalid_type",
      message: "Only JPEG, PNG, WebP and GIF images are allowed.",
    };
  }
  if (file.data.byteLength === 0 || file.data.byteLength > MAX_FILE_BYTES) {
    return {
      ok: false,
      error: "file_too_large",
      message: `Images must be between 1 byte and ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
    };
  }

  if (!matchesImageSignature(file.data, file.mime)) {
    return {
      ok: false,
      error: "invalid_type",
      message: "The file is not a valid JPEG, PNG, WebP or GIF image.",
    };
  }

  const maxBytes = effective?.pkg.maxUploadBytes ?? null;
  if (maxBytes != null) {
    const used = await usedUploadBytes(userId);
    if (used + file.data.byteLength > maxBytes) {
      return {
        ok: false,
        error: "limit_exceeded",
        message: `Your package allows ${Math.floor(maxBytes / 1024 / 1024)} MB of uploads.`,
      };
    }
  }

  let blobStore: BlobStore;
  try {
    blobStore = store ?? (await getBlobStore());
  } catch {
    return {
      ok: false,
      error: "store_unavailable",
      message: "Image storage is not configured on this deployment.",
    };
  }

  const id = randomUUID();
  const key = `uploads/${userId}/${eventId}/${id}.${ext}`;
  const url = await blobStore.put(key, file.data, file.mime);
  const rows = await db
    .insert(schema.upload)
    .values({
      id,
      ownerId: userId,
      eventId,
      url,
      bytes: file.data.byteLength,
      mime: file.mime,
    })
    .returning();
  return { ok: true, upload: rows[0] };
}

export async function listUploads(
  userId: string,
  eventId: string,
): Promise<Upload[]> {
  const db = getDb();
  return db
    .select()
    .from(schema.upload)
    .where(and(eq(schema.upload.eventId, eventId), eq(schema.upload.ownerId, userId)));
}

export async function deleteUpload(
  userId: string,
  uploadId: string,
  store?: BlobStore,
): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .delete(schema.upload)
    .where(and(eq(schema.upload.id, uploadId), eq(schema.upload.ownerId, userId)))
    .returning({ url: schema.upload.url });
  if (rows.length === 0) return false;
  try {
    const blobStore = store ?? (await getBlobStore());
    await blobStore.del(rows[0].url);
  } catch (error) {
    // Row is gone; a store failure must not resurrect it.
    console.error("failed to delete blob", error);
  }
  return true;
}

/** Total uploaded bytes for a user (drives the package storage limit). */
export async function usedUploadBytes(userId: string): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ total: sum(schema.upload.bytes) })
    .from(schema.upload)
    .where(eq(schema.upload.ownerId, userId));
  return Number(rows[0]?.total ?? 0);
}
