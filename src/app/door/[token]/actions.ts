"use server";

import { doorCheckIn, doorOfflineList, doorLookup, doorSearch, type DoorGuest, type DoorResult } from "@/server/services/checkin";

/** Door staff actions. Every call re-checks the token; nothing else is reachable. */
export type DoorView =
  | { kind: "ok"; guest: DoorGuest }
  | { kind: "duplicate" | "checked_in"; guest: DoorGuest; at: string; arrived: number }
  | { kind: "revoked" | "wrong_event" | "invalid" | "link_invalid" | "rate_limited" | "offline" };

function view(r: DoorResult): DoorView {
  if (r.kind === "duplicate" || r.kind === "checked_in") {
    return { kind: r.kind, guest: r.guest, at: r.at.toISOString(), arrived: r.arrived };
  }
  return r;
}

export async function doorLookupAction(token: string, code: string): Promise<DoorView> {
  return view(await doorLookup(token, code));
}

export async function doorCheckInAction(token: string, code: string, arrived: number, at?: string): Promise<DoorView> {
  const when = at ? new Date(at) : undefined;
  return view(await doorCheckIn(token, code, arrived, when && !Number.isNaN(when.getTime()) ? when : undefined));
}

export async function doorSearchAction(token: string, query: string) {
  const r = await doorSearch(token, query);
  return Array.isArray(r) ? { guests: r } : { error: r.error };
}

export async function doorOfflineListAction(token: string) {
  const r = await doorOfflineList(token);
  return "error" in r ? { error: r.error } : { guests: r.guests, expiresAt: r.expiresAt.toISOString() };
}
