import { describe, expect, it } from "vitest";

import { shareMessage, whatsappShareUrl } from "@/lib/share";

describe("shareMessage", () => {
  const input = {
    guestName: "Sara",
    eventTitle: "Ahmad & Lina's Wedding",
    link: "https://bawwab.example/g/abc123",
  };

  it("builds an English message with guest name, event title and link", () => {
    const msg = shareMessage("en", input);
    expect(msg).toContain("Sara");
    expect(msg).toContain("Ahmad & Lina's Wedding");
    expect(msg).toContain("https://bawwab.example/g/abc123");
  });

  it("builds an Arabic message with guest name, event title and link", () => {
    const msg = shareMessage("ar", input);
    expect(msg).toContain("Sara");
    expect(msg).toContain("Ahmad & Lina's Wedding");
    expect(msg).toContain("https://bawwab.example/g/abc123");
    expect(/[\u0600-\u06FF]/.test(msg)).toBe(true);
  });

  it("does not put the guest name in the link", () => {
    const msg = shareMessage("en", input);
    expect(input.link).not.toContain("Sara");
    expect(msg).toMatch(/\/g\/abc123$/);
  });
});

describe("whatsappShareUrl", () => {
  it("encodes the message as the wa.me text parameter", () => {
    const url = whatsappShareUrl("Hi Sara! link: https://bawwab.example/g/abc123");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent("Hi Sara!"));
    expect(url).toContain(encodeURIComponent("https://bawwab.example/g/abc123"));
  });

  it("encodes Arabic text", () => {
    const url = whatsappShareUrl("أهلاً سارة");
    expect(url).toContain(encodeURIComponent("أهلاً سارة"));
  });
});
