import type { TemplateProps } from "../types";

/** Fun Birthday template: bright, bold, mobile-first. */
export function BirthdayFun({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#d6495b";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center p-8 text-center"
      style={{ backgroundColor: accent, color: "#fff" }}
    >
      <p className="text-5xl" aria-hidden>
        🎉
      </p>
      {guestName ? (
        <p className="mt-6 text-xl font-medium">
          {isAr ? `هيّا ${guestName}!` : `Hey ${guestName}!`}
        </p>
      ) : (
        <p className="mt-6 text-xl font-medium">
          {isAr ? "أنت مدعو!" : "You're invited!"}
        </p>
      )}
      <h1 className="mt-3 text-3xl font-extrabold">
        {isAr
          ? `حفلة عيد ميلاد ${content.celebrant_name}`
          : `${content.celebrant_name}'s Birthday Party`}
      </h1>
      {content.age && content.age !== "other" && (
        <p className="mt-2 inline-block rounded-full bg-white/20 px-4 py-1 text-lg font-bold">
          {content.age}
        </p>
      )}
      {content.message && <p className="mt-4">{content.message}</p>}
      <div className="mt-6 space-y-1 text-base font-medium">
        <p>{content.date}{content.time ? ` · ${content.time}` : ""}</p>
        <p>{content.venue}</p>
      </div>
    </div>
  );
}
