import { describe, expect, it } from "vitest";

import { isBotUserAgent } from "@/server/open-tracking";

describe("isBotUserAgent", () => {
  it("flags link-preview bots", () => {
    const bots = [
      "WhatsApp/2.23.20.0 A",
      "TelegramBot (like TwitterBot)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
      "Twitterbot/1.0",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0)",
      "LinkedInBot/1.0",
      "Discordbot/2.0",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0",
      "curl/8.4.0",
    ];
    for (const ua of bots) {
      expect(isBotUserAgent(ua), ua).toBe(true);
    }
  });

  it("does not flag ordinary browsers", () => {
    const browsers = [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.43 Mobile Safari/537.36",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15",
    ];
    for (const ua of browsers) {
      expect(isBotUserAgent(ua), ua).toBe(false);
    }
  });

  it("treats a missing user agent as human (not proof of a bot)", () => {
    expect(isBotUserAgent(null)).toBe(false);
  });
});
