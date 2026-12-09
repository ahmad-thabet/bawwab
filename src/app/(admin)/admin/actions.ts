"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import { handleUpgradeRequest } from "@/server/services/upgrades";

export async function handleUpgradeAction(id: string) {
  const admin = await requireAdmin();
  await handleUpgradeRequest(admin.id, id);
  revalidatePath("/admin");
}
