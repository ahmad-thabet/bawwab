import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { getMessages, isLocale, isRtl } from "@/i18n";
import { getInvite } from "@/server/services/invites";

import { InviteForm } from "./invite-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Bawwab",
  robots: { index: false, follow: false },
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const info = await getInvite(token);
  const locale = info.locale && isLocale(info.locale) ? info.locale : "en";
  const t = getMessages(locale).invite;
  return (
    <div dir={isRtl(locale) ? "rtl" : "ltr"} lang={locale} className="flex flex-1 flex-col">
      <AuthShell title={t.title}>
        {info.status === "valid" ? (
          <>
            <p className="mt-2 text-sm text-stone-600">
              {t.welcome.replace("{name}", info.name)}
            </p>
            <InviteForm token={token} locale={locale} />
          </>
        ) : (
          <>
            <p className="mt-3 text-sm text-red-700" role="alert">
              {t[info.status]}
            </p>
            <Link href="/login" className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
              {t.signIn}
            </Link>
          </>
        )}
      </AuthShell>
    </div>
  );
}
