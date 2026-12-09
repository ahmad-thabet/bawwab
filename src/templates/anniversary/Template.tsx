import type { TemplateProps } from "../types";

/** Anniversary template: soft background, one accent band. System fonts only. */
export function Anniversary({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#9f1239";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center bg-stone-50 p-8 text-center text-stone-900"
    >
      <p className="text-5xl" aria-hidden>
        💍
      </p>
      <p className="mt-4 text-sm font-semibold tracking-[0.2em] uppercase" style={{ color: accent }}>
        {isAr ? "احتفال بذكرى سنوية" : "Anniversary Celebration"}
      </p>
      <p className="mt-6 text-lg">
        {guestName
          ? isAr
            ? `مرحباً ${guestName}، أنت مدعو`
            : `Hello ${guestName}, you are invited`
          : isAr
            ? "أنت مدعو"
            : "You are invited"}
      </p>
      <h1 className="mt-3 text-4xl font-bold">{content.couple_names}</h1>
      {content.message && <p className="mt-4 max-w-md">{content.message}</p>}
      <div className="mt-8 w-full max-w-md rounded-xl p-5 text-white" style={{ backgroundColor: accent }}>
        <p className="text-lg font-semibold">
          {content.date}
          {content.time ? ` · ${content.time}` : ""}
        </p>
        <p className="mt-1">{content.venue}</p>
      </div>
    </div>
  );
}
