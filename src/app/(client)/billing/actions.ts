"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/server/guards";
import { submitPayment } from "@/server/services/payments";

export async function submitPaymentAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const file = formData.get("receipt");
  const receipt =
    file instanceof File && file.size > 0
      ? { data: new Uint8Array(await file.arrayBuffer()), mime: file.type }
      : null;
  const r = await submitPayment(user.id, String(formData.get("invoiceId") ?? ""), {
    methodId: String(formData.get("methodId") ?? "") || null,
    reference: String(formData.get("reference") ?? ""),
    receipt,
  });
  revalidatePath("/billing");
  redirect(`/billing?note=${r.ok ? "sent" : r.error}`);
}
