import type { Messages } from ".";

/** Admin actions return error codes; this renders one in the user's language. */
export function adminError(t: Messages, code?: string): string {
  const err = t.app.admin.err as Record<string, string>;
  return (code && err[code]) || err.generic;
}
