/** Display helpers shared by server pages and client components. */

/** Display helper: INV-7 style numbers. */
export function invoiceNumber(n: number): string {
  return `INV-${n}`;
}

export function formatAmount(amount: number, currency: string): string {
  return `${amount} ${currency}`;
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Readable invoice reference, e.g. BW-0007-K4F2. Unique via the invoice number. */
export function newInvoiceReference(number: number, random: () => number = Math.random): string {
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += REF_ALPHABET[Math.floor(random() * REF_ALPHABET.length)];
  return `BW-${String(number).padStart(4, "0")}-${suffix}`;
}
