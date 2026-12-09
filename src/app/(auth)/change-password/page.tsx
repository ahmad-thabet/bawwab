import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth-shell";
import { getSessionUser } from "@/server/guards";

import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect(user.role === "admin" ? "/admin" : "/dashboard");
  return (
    <AuthShell
      title="Choose a new password"
      subtitle="An administrator set a temporary password for you. Replace it to continue."
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
