import type { Messages } from "@/i18n";

import type { GuestFormState } from "./actions";

/** Maps a guest action error code to text in the user's language. */
export function guestErrorText(t: Messages, code: NonNullable<GuestFormState["error"]>): string {
  const g = t.app.guests;
  switch (code) {
    case "event_not_found": return g.errEventNotFound;
    case "guest_not_found": return g.errGuestNotFound;
    case "limit_exceeded": return g.errLimit;
    case "feature_disabled": return g.errFeature;
    case "no_subscription": return g.errNoSubscription;
    case "name_required": return g.errNameRequired;
    case "too_large": return g.errTooLarge;
    case "no_rows": return g.errNoRows;
    case "group_exists": return t.app.groups.errExists;
    case "group_not_found": return t.app.groups.errNotFound;
    default: return g.errGeneric;
  }
}
