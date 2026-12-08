import type { TemplateProps } from "../types";

/** Graduation Party template: cap-and-scroll motif, bold accent band. */
export function GraduationParty({ content, guestName, locale }: TemplateProps) {
  const accent = content.accent_color || "#1e40af";
  const isAr = locale === "ar";
  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 p-8 text-center text-neutral-900"
    >
      <p className="text-5xl" aria-hidden>
        🎓
      </p>
      <p
        className="mt-4 text-sm font-semibold tracking-[0.25em] uppercase"
        style={{ color: accent }}
      >
        {isAr ? "حفلة تخرج" : "Graduation Party"}
      </p>
      {guestName ? (
        <p className="mt-6 text-lg">
          {isAr ? `مرحباً ${guestName}، أنت مدعو` : `Hello ${guestName}, you are invited`}
        </p>
      ) : (
        <p className="mt-6 text-lg">{isAr ? "أنت مدعو" : "You are invited"}</p>
      )}
      <h1 className="mt-3 text-4xl font-bold">{content.graduate_name}</h1>
      {content.degree && (
        <p className="mt-2 text-lg text-neutral-600">{content.degree}</p>
      )}
      {content.message && <p className="mt-4 max-w-md">{content.message}</p>}
      <div
        className="mt-8 w-full max-w-md rounded-xl p-5 text-white"
        style={{ backgroundColor: accent }}
      >
        <p className="text-lg font-semibold">
          {content.date}
          {content.time ? ` · ${content.time}` : ""}
        </p>
        <p className="mt-1">{content.venue}</p>
      </div>
    </div>
  );
}
