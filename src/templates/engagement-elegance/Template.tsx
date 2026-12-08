import type { TemplateProps } from "../types";

/** Elegant Engagement template: soft cream palette, gold accent ring. */
export function EngagementElegance({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#b8860b";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center bg-[#fdfbf7] p-8 text-center text-neutral-800"
    >
      <div
        className="flex h-20 w-20 items-center justify-center rounded-full border-2"
        style={{ borderColor: accent }}
        aria-hidden
      >
        <span className="text-3xl">💍</span>
      </div>
      <p
        className="mt-6 text-sm tracking-[0.3em] uppercase"
        style={{ color: accent }}
      >
        {isAr ? "دعوة خطوبة" : "Engagement Invitation"}
      </p>
      {guestName ? (
        <p className="mt-6 text-lg">
          {isAr ? `عزيزنا ${guestName}، أنت مدعو` : `Dear ${guestName}, you are invited`}
        </p>
      ) : (
        <p className="mt-6 text-lg">{isAr ? "أنت مدعو" : "You are invited"}</p>
      )}
      <h1 className="mt-4 font-serif text-4xl font-semibold">
        {content.couple_names}
      </h1>
      {content.message && <p className="mt-4 italic">{content.message}</p>}
      <div className="mt-8 space-y-1 text-base">
        <p>
          {content.date}
          {content.time ? ` · ${content.time}` : ""}
        </p>
        <p>{content.venue}</p>
      </div>
      <div
        className="mt-10 h-px w-24"
        style={{ backgroundColor: accent }}
        aria-hidden
      />
    </div>
  );
}
