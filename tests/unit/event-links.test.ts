import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { EventLinks } from "@/components/event-links";
import { eventLinks } from "@/lib/event-links";
import { getTemplate } from "@/templates";

const wedding = getTemplate("wedding-classic")!.manifest;

describe("eventLinks", () => {
  it("builds a timed Google Calendar URL with venue", () => {
    const { calendarUrl } = eventLinks(
      wedding,
      { date: "2026-06-20", time: "18:30", venue: "Grand Hall, Ramallah" },
      "Layla & Omar",
    );
    expect(calendarUrl).toBeTruthy();
    const url = new URL(calendarUrl!);
    expect(url.origin + url.pathname).toBe(
      "https://calendar.google.com/calendar/render",
    );
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Layla & Omar");
    expect(url.searchParams.get("dates")).toBe("20260620T183000/20260620T213000");
    expect(url.searchParams.get("location")).toBe("Grand Hall, Ramallah");
  });

  it("builds an all-day calendar URL when the template has no time value", () => {
    const { calendarUrl } = eventLinks(
      wedding,
      { date: "2026-06-20", venue: "Grand Hall" },
      "Party",
    );
    const url = new URL(calendarUrl!);
    expect(url.searchParams.get("dates")).toBe("20260620/20260621");
  });

  it("wraps past midnight for late start times", () => {
    const { calendarUrl } = eventLinks(
      wedding,
      { date: "2026-06-20", time: "23:00", venue: "Hall" },
      "Party",
    );
    const url = new URL(calendarUrl!);
    expect(url.searchParams.get("dates")).toBe("20260620T230000/20260621T020000");
  });

  it("builds a Google Maps search URL from the location field", () => {
    const { mapsUrl } = eventLinks(
      wedding,
      { date: "2026-06-20", venue: "Grand Hall, Ramallah" },
      "Party",
    );
    expect(mapsUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=Grand%20Hall%2C%20Ramallah",
    );
  });

  it("returns no calendar link without a date value", () => {
    const { calendarUrl, mapsUrl } = eventLinks(wedding, { venue: "Hall" }, "Party");
    expect(calendarUrl).toBeNull();
    expect(mapsUrl).toBeTruthy();
  });
});

describe("EventLinks component", () => {
  const links = {
    calendarUrl: "https://calendar.google.com/calendar/render?action=TEMPLATE",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Hall",
  };

  it("renders English labels", () => {
    const html = renderToStaticMarkup(
      createElement(EventLinks, { ...links, locale: "en" }),
    );
    expect(html).toContain("Add to calendar");
    expect(html).toContain("Open in Maps");
  });

  it("renders Arabic labels with RTL", () => {
    const html = renderToStaticMarkup(
      createElement(EventLinks, { ...links, locale: "ar" }),
    );
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("أضف إلى التقويم");
    expect(html).toContain("افتح في الخرائط");
  });

  it("renders nothing when both links are null", () => {
    const html = renderToStaticMarkup(
      createElement(EventLinks, { calendarUrl: null, mapsUrl: null, locale: "en" }),
    );
    expect(html).toBe("");
  });
});
