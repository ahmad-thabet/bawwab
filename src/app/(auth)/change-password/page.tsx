import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/i18n/server";
import { getSessionUser } from "@/server/guards";

import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const { t } = await getT();
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect(user.role === "admin" ? "/admin" : "/dashboard");
  return (
    <AuthShell
      title={t.app.auth.changeTitle}
      subtitle={t.app.auth.changeSubtitle}
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
