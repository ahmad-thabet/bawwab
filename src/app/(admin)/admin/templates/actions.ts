"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/guards";
import { setTemplateEnabled } from "@/server/services/admin";

export async function setTemplateEnabledAction(
  key: string,
  enabled: boolean,
): Promise<void> {
  const admin = await requireAdmin();
  await setTemplateEnabled(admin.id, key, enabled);
  revalidatePath("/admin/templates");
}
