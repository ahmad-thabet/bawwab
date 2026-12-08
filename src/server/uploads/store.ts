/**
 * Blob storage interface for image uploads (plan v0.2.0). Production uses
 * Vercel Blob when BLOB_READ_WRITE_TOKEN is set; tests use the fake store.
 * Without the token, uploads are unavailable and the app behaves as if the
 * feature did not exist (the uploads package flag stays inert).
 */

export type BlobStore = {
  /** Stores data under key and returns its public URL. */
  put(key: string, data: Uint8Array, contentType: string): Promise<string>;
  /** Deletes the object behind url. Missing objects are ignored. */
  del(url: string): Promise<void>;
};

export function blobStoreConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Vercel Blob store. Requires BLOB_READ_WRITE_TOKEN (operator config). */
export async function getBlobStore(): Promise<BlobStore> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN is not set");
  }
  const { put, del } = await import("@vercel/blob");
  return {
    put: async (key, data, contentType) => {
      const blob = await put(key, Buffer.from(data), {
        access: "public",
        contentType,
        token: process.env.BLOB_READ_WRITE_TOKEN,
      });
      return blob.url;
    },
    del: async (url) => {
      await del(url, { token: process.env.BLOB_READ_WRITE_TOKEN });
    },
  };
}

/** In-memory store for tests: no network, no credentials. */
export function createFakeBlobStore(baseUrl = "https://blob.test"): BlobStore & {
  objects: Map<string, Uint8Array>;
} {
  const objects = new Map<string, Uint8Array>();
  return {
    objects,
    put: async (key, data) => {
      objects.set(key, data);
      return `${baseUrl}/${key}`;
    },
    del: async (url) => {
      const key = url.startsWith(`${baseUrl}/`) ? url.slice(baseUrl.length + 1) : url;
      objects.delete(key);
    },
  };
}
