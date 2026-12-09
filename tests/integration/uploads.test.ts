import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import {
  deleteUpload,
  listUploads,
  uploadImage,
  usedUploadBytes,
  MAX_FILE_BYTES,
} from "@/server/services/uploads";
import { assignPackage, createPackage } from "@/server/services/packages";
import { createFakeBlobStore } from "@/server/uploads/store";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let ownerId: string;
let eventId: string;
const store = createFakeBlobStore();

async function newOwner(name: string, withUploads: boolean, maxUploadBytes?: number) {
  const stamp = Date.now() + Math.random();
  await createAdminUser({
    name,
    email: `${name.toLowerCase()}-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  const id = users.find((u) => u.name === name)!.id;
  if (withUploads) {
    const pkg = await createPackage({
      name: `uploads-${stamp}`,
      maxEvents: 100,
      maxGuestsPerEvent: 100,
      allowedTemplates: ["wedding-classic"],
      personalLinks: true,
      csvImport: true,
      uploads: true,
      maxUploadBytes: maxUploadBytes ?? null,
    });
    await assignPackage(id, pkg.id);
  } else {
    await grantTestPackage(id);
  }
  const created = await createEvent({
    ownerId: id,
    templateKey: "wedding-classic",
    title: "Uploads test",
    locale: "en",
  });
  if (!created.ok) throw new Error("setup failed");
  return { userId: id, eventId: created.event.id };
}

beforeAll(async () => {
  const ctx = await newOwner("UploadHost", true);
  ownerId = ctx.userId;
  eventId = ctx.eventId;
});

const png = (n = 8) => {
  const b = new Uint8Array(n);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return b;
};

describe("uploadImage", () => {
  it("stores an image against the fake store and records the row", async () => {
    const data = png(12);
    const result = await uploadImage(ownerId, eventId, { data, mime: "image/png" }, store);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.upload.url).toMatch(/^https:\/\/blob\.test\/uploads\//);
    expect(result.upload.bytes).toBe(12);
    expect(result.upload.mime).toBe("image/png");
    expect(store.objects.size).toBe(1);
    const uploads = await listUploads(ownerId, eventId);
    expect(uploads).toHaveLength(1);
    expect(await usedUploadBytes(ownerId)).toBe(12);
  });

  it("rejects a non-image type server-side", async () => {
    const result = await uploadImage(
      ownerId,
      eventId,
      { data: new Uint8Array([1]), mime: "text/html" },
      store,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("invalid_type");
  });

  it("rejects a file over the per-file cap", async () => {
    const result = await uploadImage(
      ownerId,
      eventId,
      { data: new Uint8Array(MAX_FILE_BYTES + 1), mime: "image/png" },
      store,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("file_too_large");
  });

  it("rejects a file whose bytes do not match its declared type", async () => {
    const html = new TextEncoder().encode("<script>alert(1)</script>");
    const result = await uploadImage(ownerId, eventId, { data: html, mime: "image/png" }, store);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("invalid_type");
    const svg = await uploadImage(ownerId, eventId, { data: png(), mime: "image/svg+xml" }, store);
    expect(svg.ok).toBe(false);
  });

  it("rejects uploads when the package has uploads disabled", async () => {
    const ctx = await newOwner("NoUploadHost", false);
    const result = await uploadImage(
      ctx.userId,
      ctx.eventId,
      { data: new Uint8Array([1]), mime: "image/png" },
      store,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("feature_off");
  });

  it("rejects an upload over the package storage budget", async () => {
    const ctx = await newOwner("TightHost", true, 10);
    const first = await uploadImage(
      ctx.userId,
      ctx.eventId,
      { data: png(8), mime: "image/png" },
      store,
    );
    expect(first.ok).toBe(true);
    const second = await uploadImage(
      ctx.userId,
      ctx.eventId,
      { data: png(8), mime: "image/png" },
      store,
    );
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("limit_exceeded");
  });

  it("rejects uploads for an event owned by someone else", async () => {
    const ctx = await newOwner("OtherHost", true);
    const result = await uploadImage(
      ctx.userId,
      eventId,
      { data: new Uint8Array([1]), mime: "image/png" },
      store,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("not_found");
  });

  it("fails cleanly when no blob store is configured", async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const result = await uploadImage(ownerId, eventId, {
      data: png(),
      mime: "image/png",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("store_unavailable");
  });

  it("deleteUpload removes the row and the blob", async () => {
    const result = await uploadImage(
      ownerId,
      eventId,
      { data: new Uint8Array([0xff, 0xd8, 0xff, 9]), mime: "image/jpeg" },
      store,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const before = store.objects.size;
    const deleted = await deleteUpload(ownerId, result.upload.id, store);
    expect(deleted).toBe(true);
    expect(store.objects.size).toBe(before - 1);
    const uploads = await listUploads(ownerId, eventId);
    expect(uploads.find((u) => u.id === result.upload.id)).toBeUndefined();
  });
});
