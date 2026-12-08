import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildTransport,
  emailConfig,
  isEmailConfigured,
  sendEmail,
  type EmailMessage,
} from "@/server/email";

const ENV_KEYS = ["EMAIL_FROM", "RESEND_API_KEY", "SMTP_URL"] as const;

function clearEmailEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

afterEach(() => {
  clearEmailEnv();
  vi.unstubAllGlobals();
});

describe("emailConfig", () => {
  it("is null without any config (default: off)", () => {
    clearEmailEnv();
    expect(emailConfig()).toBeNull();
    expect(isEmailConfigured()).toBe(false);
  });

  it("is null when EMAIL_FROM is missing even with a provider key", () => {
    clearEmailEnv();
    process.env.RESEND_API_KEY = "rk_test";
    expect(emailConfig()).toBeNull();
  });

  it("picks Resend when RESEND_API_KEY and EMAIL_FROM are set", () => {
    clearEmailEnv();
    process.env.EMAIL_FROM = "Bawwab <noreply@example.com>";
    process.env.RESEND_API_KEY = "rk_test";
    expect(emailConfig()).toEqual({
      from: "Bawwab <noreply@example.com>",
      provider: "resend",
    });
  });

  it("picks SMTP when only SMTP_URL and EMAIL_FROM are set", () => {
    clearEmailEnv();
    process.env.EMAIL_FROM = "noreply@example.com";
    process.env.SMTP_URL = "smtps://user:pass@smtp.example.com:465";
    expect(emailConfig()).toEqual({ from: "noreply@example.com", provider: "smtp" });
  });
});

describe("sendEmail", () => {
  const message: EmailMessage = {
    to: "client@example.com",
    subject: "Reset",
    text: "temporary password",
  };

  it("is a no-op without config (no-config behavior unchanged)", async () => {
    clearEmailEnv();
    const result = await sendEmail(message);
    expect(result).toEqual({ sent: false, reason: "not_configured" });
  });

  it("uses an injected transport without consulting config", async () => {
    clearEmailEnv();
    const sent: EmailMessage[] = [];
    const result = await sendEmail(message, async (m) => {
      sent.push(m);
    });
    expect(result).toEqual({ sent: true });
    expect(sent).toEqual([message]);
  });

  it("propagates transport errors", async () => {
    clearEmailEnv();
    await expect(
      sendEmail(message, async () => {
        throw new Error("smtp down");
      }),
    ).rejects.toThrow("smtp down");
  });
});

describe("buildTransport (resend)", () => {
  it("posts the message to the Resend API with the bearer key", async () => {
    process.env.RESEND_API_KEY = "rk_test";
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response("{}", { status: 200 });
    });
    const transport = await buildTransport({
      from: "noreply@example.com",
      provider: "resend",
    });
    await transport({ to: "a@b.c", subject: "Hi", text: "body" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].init.headers).toMatchObject({
      Authorization: "Bearer rk_test",
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      from: "noreply@example.com",
      to: "a@b.c",
      subject: "Hi",
      text: "body",
    });
  });

  it("throws on a non-OK Resend response", async () => {
    process.env.RESEND_API_KEY = "rk_test";
    vi.stubGlobal("fetch", async () => new Response("no", { status: 422 }));
    const transport = await buildTransport({
      from: "noreply@example.com",
      provider: "resend",
    });
    await expect(
      transport({ to: "a@b.c", subject: "Hi", text: "body" }),
    ).rejects.toThrow("HTTP 422");
  });
});
