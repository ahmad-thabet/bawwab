import type { TemplateProps } from "../types";

/**
 * Classic Wedding template. Renders the same on the public page and in
 * the editor preview (plan section 5). Logical CSS properties only.
 */
export function WeddingClassic({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#8c6d4f";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f2] p-8 text-center text-neutral-800"
    >
      <p className="text-sm tracking-[0.3em] uppercase" style={{ color: accent }}>
        {isAr ? "دعوة زفاف" : "Wedding Invitation"}
      </p>
      {guestName ? (
        <p className="mt-8 text-lg">
          {isAr ? `مرحباً ${guestName}، أنت مدعو` : `Hello ${guestName}, you are invited`}
        </p>
      ) : (
        <p className="mt-8 text-lg">{isAr ? "أنت مدعو" : "You are invited"}</p>
      )}
      <h1 className="mt-4 font-serif text-4xl font-semibold">
        {content.couple_names}
      </h1>
      {content.message && <p className="mt-4 italic">{content.message}</p>}
      <div className="mt-8 space-y-1 text-base">
        <p>{content.date}{content.time ? ` · ${content.time}` : ""}</p>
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
