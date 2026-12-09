import { getT } from "@/i18n/server";
import { adminTwoFactorRequired, requireAdminAllow2faSetup } from "@/server/guards";

import { SecurityPanel } from "./security-panel";

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await requireAdminAllow2faSetup();
  const { t } = await getT();
  const required = await adminTwoFactorRequired();
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">{t.app.sec.title}</h1>
      <p className="mt-1 text-sm text-stone-600">{t.app.sec.intro}</p>
      {required && !user.twoFactorEnabled && (
        <p role="status" className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{t.app.sec.requiredBanner}</p>
      )}
      <SecurityPanel enabled={user.twoFactorEnabled} required={required} />
    </main>
  );
}
