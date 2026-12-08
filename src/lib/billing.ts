/** Display helpers shared by server pages and client components. */

/** Display helper: INV-7 style numbers. */
export function invoiceNumber(n: number): string {
  return `INV-${n}`;
}

export function formatAmount(amount: number, currency: string): string {
  return `${amount} ${currency}`;
}
