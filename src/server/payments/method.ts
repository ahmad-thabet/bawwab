import { markInvoicePaid, type BillingResult } from "../services/billing";

export type PaymentKind = "bank_transfer" | "wallet" | "cash" | "other";

/**
 * A way of getting an invoice paid (plan v0.11.0 item 4). Today there is one
 * adapter, "manual": the client pays outside the app and the admin confirms.
 * A provider adapter would implement the same interface; see docs/payment-methods.md.
 */
export interface PaymentMethod {
  /** Stable key, stored nowhere yet; used to pick the adapter. */
  readonly key: string;
  /** True when a person must confirm the payment (manual transfers). */
  readonly needsManualConfirmation: boolean;
  /** Marks the invoice paid and applies its package. */
  settle(adminId: string, invoiceId: string, input: { kind: PaymentKind; reference?: string }): Promise<BillingResult>;
}

/** Bank transfer, wallet, cash: the admin confirms, nothing is charged by the app. */
export const manualPaymentMethod: PaymentMethod = {
  key: "manual",
  needsManualConfirmation: true,
  settle: (adminId, invoiceId, input) => markInvoicePaid(adminId, invoiceId, { method: input.kind, reference: input.reference }),
};

const registry = new Map<string, PaymentMethod>([[manualPaymentMethod.key, manualPaymentMethod]]);

export function getPaymentMethod(key = "manual"): PaymentMethod | null {
  return registry.get(key) ?? null;
}

/** Providers register here when they exist. */
export function registerPaymentMethod(method: PaymentMethod): void {
  registry.set(method.key, method);
}
