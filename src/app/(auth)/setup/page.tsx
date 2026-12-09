import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/i18n/server";
import { adminExists } from "@/server/services/setup";

import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const { t } = await getT();
  // The page locks permanently once an admin exists (plan section 10).
  if (await adminExists()) {
    return (
      <AuthShell title={t.app.auth.setupDoneTitle}>
        <p className="mt-2 text-sm text-stone-500">
          {t.app.auth.setupLocked}
        </p>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title={t.app.auth.setupTitle}
      subtitle={t.app.auth.setupSubtitle}
    >
      <SetupForm />
    </AuthShell>
  );
}
