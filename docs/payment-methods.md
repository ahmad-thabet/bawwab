# Payment methods

Bawwab never charges anyone. Today every payment is manual:

1. The admin adds ways to pay under **Admin > Payments** (bank, wallet, cash), with instructions in English and Arabic.
2. A client sees them on **Billing**, pays outside the app, quoting the invoice reference (for example `BW-0007-K4F2`), then taps "I paid" with an optional receipt photo.
3. The admin checks it and marks it received (the invoice is paid and its package applied) or rejects it with a reason.

Overdue invoices (open and past their due date, 14 days by default) are listed on the same page. Reminder emails work only when email is set up (`EMAIL_FROM` plus a provider key) and are sent at most once a week per invoice.

## Adding a payment provider

Implement `PaymentMethod` from `src/server/payments/method.ts` and call `registerPaymentMethod`:

- `key`: a unique name.
- `needsManualConfirmation`: `false` when the provider confirms the payment itself.
- `settle(adminId, invoiceId, input)`: must end by calling `markInvoicePaid`.

A provider needs its own account and keys, so it must stay off unless those are set. Keep the secrets in environment variables, never in the repo, and add a fake transport so tests do not need the real service. The built-in adapter is `manualPaymentMethod`.
