import { bigint, boolean, index, integer, pgTable, text, timestamp, unique, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Key-value site settings managed by the operator (site name, logo,
 * default language, ...). See docs/plan.md section 9.
 */
export const siteSetting = pgTable("site_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// --- Auth tables (Better Auth core schema, plan section 8) ---

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role", { enum: ["admin", "client"] })
    .notNull()
    .default("client"),
  locale: text("locale").notNull().default("en"),
  disabled: boolean("disabled").notNull().default(false),
  /** Set when an admin chose the user's password; they must replace it. */
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  /** Set by the two-factor plugin once TOTP is verified. */
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
    mode: "date",
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
    mode: "date",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

/** Better Auth database-backed rate limiting. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key"),
  count: integer("count"),
  lastRequest: bigint("last_request", { mode: "number" }),
});

/**
 * App-wide fixed-window rate limiting (plan v0.2.0). Keys are HMAC-SHA256
 * hashes peppered with AUTH_SECRET; raw IPs are never stored or logged.
 * One row per hashed key; the count resets when the window rolls over.
 */
export const rateLimitBucket = pgTable("rate_limit_bucket", {
  keyHash: text("key_hash").primaryKey(),
  count: integer("count").notNull(),
  /** Hits in the window before the current one (weighted estimate). */
  prevCount: integer("prev_count").notNull().default(0),
  windowStartedAt: bigint("window_started_at", { mode: "number" }).notNull(),
});

/** An invitation built from a template by a client (plan section 9). */
export const event = pgTable("event", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  templateKey: text("template_key").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(), // validated JSON (template manifest schema)
  locale: text("locale").notNull().default("en"),
  rsvpEnabled: boolean("rsvp_enabled").notNull().default(false),
  rsvpDeadline: timestamp("rsvp_deadline", { withTimezone: true, mode: "date" }),
  /** IANA zone the event happens in (null = floating local time). */
  timeZone: text("time_zone"),
  /** Client-edited invitation message per language (null = built-in text). */
  messageEn: text("message_en"),
  messageAr: text("message_ar"),
  maxPartySize: integer("max_party_size"), // nullable = no cap (plan Q2 default: client can cap)
  slug: text("slug").notNull().unique(),
  status: text("status", { enum: ["draft", "published"] })
    .notNull()
    .default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("event_owner_id_idx").on(table.ownerId)]);

/** A guest of an event, with their personal-link code (plan section 9). */
export const guest = pgTable("guest", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  group: text("group"),
  notes: text("notes"),
  /** WhatsApp number, digits only with country code; never logged. */
  phone: text("phone"),
  /** Email address for invitations and reminders (optional). */
  email: text("email"),
  /** Client opted this guest in to automatic reminders. */
  remindOptIn: boolean("remind_opt_in").notNull().default(false),
  /** Largest party this guest may RSVP for; null = use the event maximum. */
  maxParty: integer("max_party"),
  /** Set by the client once the invitation was sent to this guest. */
  sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
  code: text("code").notNull().unique(),
  revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
  firstOpenedAt: timestamp("first_opened_at", { withTimezone: true, mode: "date" }),
  lastOpenedAt: timestamp("last_opened_at", { withTimezone: true, mode: "date" }),
  openCount: integer("open_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("guest_event_id_idx").on(table.eventId)]);

/**
 * A named guest group of one event. Guests point at a group by name
 * (guest.group), so import and export keep working; this table lets a group
 * exist before it has guests and gives rename/delete one place to start.
 */
export const guestGroup = pgTable(
  "guest_group",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("guest_group_event_name_idx").on(table.eventId, table.name)],
);

// --- Packages and subscriptions (plan M8, section 7) ---

/**
 * A package (plan) the operator offers: limits, allowed templates and
 * feature flags. Limits are enforced server-side by assertWithinLimit.
 */
export const pkg = pgTable("package", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  priceNote: text("price_note"), // free text for MVP (plan section 7)
  durationDays: integer("duration_days"), // nullable = no expiry
  maxEvents: integer("max_events").notNull(),
  maxGuestsPerEvent: integer("max_guests_per_event").notNull(),
  maxTotalGuests: integer("max_total_guests"), // nullable = unlimited
  allowedTemplates: text("allowed_templates").notNull(), // JSON array of template keys
  personalLinks: boolean("personal_links").notNull().default(true),
  csvImport: boolean("csv_import").notNull().default(true),
  rsvp: boolean("rsvp").notNull().default(true),
  uploads: boolean("uploads").notNull().default(false),
  /** Emails a client may send per UTC day; 0 turns email off for the package. */
  maxEmailsPerDay: integer("max_emails_per_day").notNull().default(50),
  /** Total bytes of uploaded images allowed; null = unlimited. */
  maxUploadBytes: bigint("max_upload_bytes", { mode: "number" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("package_name_idx").on(table.name)]);

/**
 * An uploaded image (plan v0.2.0). The URL points at the blob store
 * (Vercel Blob in production); bytes drive the package storage limit.
 */
export const upload = pgTable("upload", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  bytes: integer("bytes").notNull(),
  mime: text("mime").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [
  index("upload_owner_id_idx").on(table.ownerId),
  index("upload_event_id_idx").on(table.eventId),
]);

/**
 * A client's subscription to a package. An expired subscription keeps
 * existing links working (grace) but blocks new content (plan M8).
 */
export const subscription = pgTable("subscription", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  packageId: text("package_id")
    .notNull()
    .references(() => pkg.id, { onDelete: "restrict" }),
  status: text("status", { enum: ["active", "expired", "cancelled"] })
    .notNull()
    .default("active"),
  /** Where the subscription came from: "admin" (assigned) or "trial" (self-signup). */
  source: text("source").notNull().default("admin"),
  /** Set for trial subscriptions; expiry rules treat it like ends_at. */
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true, mode: "date" }),
  startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("subscription_user_id_idx").on(table.userId)]);

// --- Admin area (plan M9, section 4) ---

/** Per-template enable/disable, managed by the operator. */
export const templateSetting = pgTable("template_setting", {
  key: text("key").primaryKey(), // template registry key
  enabled: boolean("enabled").notNull().default(true),
});

/**
 * One-time invite for a client to set their own password (plan v0.6.0).
 * Only the SHA-256 hash of the token is stored; the plaintext link is shown
 * to the admin once. A new invite removes the user's older unused ones.
 */
export const inviteToken = pgTable("invite_token", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("invite_token_user_idx").on(table.userId)]);

/** Audit trail of admin actions (plan section 4). */
export const auditLog = pgTable("audit_log", {
  id: text("id").primaryKey(),
  adminId: text("admin_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // e.g. client.create, package.assign
  target: text("target").notNull(), // e.g. user id, package id, setting key
  detail: text("detail"), // small JSON or free text, never secrets
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("audit_log_created_at_idx").on(table.createdAt)]);

/** A guest's RSVP to an event (plan v0.2.0: yes/no/count per guest). */
export const rsvpResponse = pgTable("rsvp_response", {
  id: text("id").primaryKey(),
  guestId: text("guest_id")
    .notNull()
    .unique()
    .references(() => guest.id, { onDelete: "cascade" }),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  status: text("status", { enum: ["yes", "no"] }).notNull(),
  partySize: integer("party_size").notNull().default(1),
  note: text("note"),
  respondedAt: timestamp("responded_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("rsvp_response_event_id_idx").on(table.eventId)]);

/**
 * Daily aggregate of invitation opens per event (plan v0.3.0). Aggregate
 * only: no per-visitor data, no cookies, no IPs.
 */
export const eventOpenDaily = pgTable("event_open_daily", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  /** UTC day, YYYY-MM-DD. */
  day: text("day").notNull(),
  count: integer("count").notNull().default(0),
}, (table) => [
  unique("event_open_daily_event_day_uniq").on(table.eventId, table.day),
  index("event_open_daily_event_id_idx").on(table.eventId),
]);

/**
 * A custom domain mapped to an event or a client (plan v0.3.0, optional).
 * The Vercel registration lives outside this table; verified_at is set
 * only after the provider confirms the domain.
 */
export const customDomain = pgTable("custom_domain", {
  id: text("id").primaryKey(),
  host: text("host").notNull().unique(),
  /** Exactly one of eventId/clientId is set (enforced in the service). */
  eventId: text("event_id").references(() => event.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => user.id, { onDelete: "cascade" }),
  verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "date" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [index("custom_domain_host_idx").on(table.host)]);

// --- Billing (plan v0.3.0: manual payments and invoices) ---

/**
 * A manually issued invoice for a client (bank/wallet transfer; no payment
 * provider integration in v0.3.0). When paid and packageId is set, the
 * client's subscription moves to that package (upgrade/downgrade flow).
 */
export const invoice = pgTable("invoice", {
  id: text("id").primaryKey(),
  /** Sequential human-facing number, shown as INV-<number>. */
  number: integer("number").notNull().unique(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  /** The package the client pays for; null = payment with no package change. */
  packageId: text("package_id").references(() => pkg.id, { onDelete: "set null" }),
  /** Whole currency units (manual invoices; no minor-unit arithmetic). */
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("ILS"),
  note: text("note"),
  status: text("status", { enum: ["open", "paid", "void"] })
    .notNull()
    .default("open"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true, mode: "date" }),
  /** Readable unique code the client quotes on the transfer, e.g. BW-0007-A1B2. */
  reference: text("reference").unique(),
  /** Payment is overdue once this has passed and the invoice is still open. */
  dueAt: timestamp("due_at", { withTimezone: true, mode: "date" }),
  /** Last time an overdue email reminder was sent. */
  remindedAt: timestamp("reminded_at", { withTimezone: true, mode: "date" }),
}, (table) => [index("invoice_user_id_idx").on(table.userId)]);

/** Record that an invoice was paid manually (transfer reference, method). */
export const payment = pgTable("payment", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id")
    .notNull()
    .unique()
    .references(() => invoice.id, { onDelete: "cascade" }),
  method: text("method", {
    enum: ["bank_transfer", "wallet", "cash", "other"],
  }).notNull(),
  /** Transfer/reference number the operator typed in. */
  reference: text("reference"),
  recordedBy: text("recorded_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

/**
 * A client's request for a bigger package (plan v0.9.0 item 5). No email:
 * the operator sees open requests on the admin dashboard and marks them handled.
 */
export const upgradeRequest = pgTable("upgrade_request", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  status: text("status", { enum: ["open", "handled"] }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  handledAt: timestamp("handled_at", { withTimezone: true, mode: "date" }),
}, (table) => [index("upgrade_request_status_idx").on(table.status)]);

/** One email send attempt per guest (plan v0.9.0 items 3 and 4). No tracking, no body stored. */
export const emailSend = pgTable("email_send", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  guestId: text("guest_id")
    .notNull()
    .references(() => guest.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["invite", "reminder"] }).notNull(),
  status: text("status", { enum: ["sent", "failed"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
}, (table) => [
  index("email_send_owner_day_idx").on(table.ownerId, table.createdAt),
  index("email_send_guest_idx").on(table.guestId),
]);

/**
 * Door staff link (plan v0.10.0 item 2). Only a hash of the token is stored;
 * the raw token is shown once to the client. Revoking sets revoked_at.
 */
export const doorLink = pgTable("door_link", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
}, (table) => [index("door_link_event_idx").on(table.eventId)]);

/** One check-in per guest; the unique guest id makes the first time win. */
export const checkin = pgTable("checkin", {
  id: text("id").primaryKey(),
  guestId: text("guest_id")
    .notNull()
    .unique()
    .references(() => guest.id, { onDelete: "cascade" }),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  arrived: integer("arrived").notNull().default(1),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true, mode: "date" }).notNull(),
}, (table) => [index("checkin_event_idx").on(table.eventId)]);

/** A way to pay, defined by the admin with instructions in both languages (plan v0.11.0 item 1). */
export const paymentMethod = pgTable("payment_method", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["bank_transfer", "wallet", "cash", "other"] }).notNull(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  instructionsEn: text("instructions_en").notNull().default(""),
  instructionsAr: text("instructions_ar").notNull().default(""),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

/** A client's "I paid" note with an optional receipt image, reviewed by the admin (item 2). */
export const paymentSubmission = pgTable("payment_submission", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id")
    .notNull()
    .references(() => invoice.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  methodId: text("method_id").references(() => paymentMethod.id, { onDelete: "set null" }),
  reference: text("reference"),
  receiptUrl: text("receipt_url"),
  status: text("status", { enum: ["pending", "accepted", "rejected"] }).notNull().default("pending"),
  rejectReason: text("reject_reason"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true, mode: "date" }),
}, (table) => [index("payment_submission_status_idx").on(table.status)]);

/** TOTP secret and backup codes (better-auth two-factor plugin). Both are encrypted by the plugin. */
export const twoFactor = pgTable("two_factor", {
  id: text("id").primaryKey(),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  verified: boolean("verified").default(true),
  failedVerificationCount: integer("failed_verification_count").default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true, mode: "date" }),
}, (table) => [index("two_factor_user_id_idx").on(table.userId)]);
