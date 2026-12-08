import { randomBytes } from "node:crypto";

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";

/** Short random URL-safe slug for generic links (plan section 6). */
export function newSlug(length = 9): string {
  const bytes = randomBytes(length);
  let slug = "";
  for (let i = 0; i < length; i++) slug += ALPHABET[bytes[i] & 63];
  return slug;
}
