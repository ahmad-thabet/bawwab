import type { TemplateProps } from "../types";

/** Corporate Event template: clean professional card on neutral background. */
export function CorporateEvent({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#1f2937";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center bg-neutral-100 p-8 text-neutral-900"
    >
      <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
        {content.company && (
          <p
            className="text-sm font-semibold tracking-[0.2em] uppercase"
            style={{ color: accent }}
          >
            {content.company}
          </p>
        )}
        {guestName ? (
          <p className="mt-4 text-base">
            {isAr ? `مرحباً ${guestName}،` : `Hello ${guestName},`}
          </p>
        ) : null}
        <p className={guestName ? "text-base" : "mt-4 text-base"}>
          {isAr ? "أنت مدعو إلى" : "You are invited to"}
        </p>
        <h1 className="mt-3 text-3xl font-bold">{content.event_title}</h1>
        <div
          className="mx-auto mt-4 h-1 w-16 rounded"
          style={{ backgroundColor: accent }}
          aria-hidden
        />
        <div className="mt-6 space-y-1 text-base">
          <p className="font-medium">
            {content.date}
            {content.time ? ` · ${content.time}` : ""}
          </p>
          <p>{content.venue}</p>
        </div>
        {content.agenda && (
          <p className="mt-6 border-t border-neutral-200 pt-4 text-sm whitespace-pre-line text-neutral-600">
            {content.agenda}
          </p>
        )}
      </div>
    </div>
  );
}
