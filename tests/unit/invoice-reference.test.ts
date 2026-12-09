import { describe, expect, it } from "vitest";

import { newInvoiceReference } from "@/lib/billing";

describe("newInvoiceReference", () => {
  it("is readable and padded", () => {
    expect(newInvoiceReference(7, () => 0)).toBe("BW-0007-AAAA");
    expect(newInvoiceReference(12345)).toMatch(/^BW-12345-[A-Z2-9]{4}$/);
  });
});
