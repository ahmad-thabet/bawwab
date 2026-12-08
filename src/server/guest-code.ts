import { randomBytes } from "node:crypto";

/** 128-bit personal-link code, base64url (plan section 6). */
export function newGuestCode(): string {
  return randomBytes(16).toString("base64url");
}
