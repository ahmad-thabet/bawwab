import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/i18n/server";
import { isSignupEnabled, trialPackageId } from "@/server/services/signup";

import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const { setup } = await searchParams;
  const { t } = await getT();
  const signupOpen = (await isSignupEnabled()) && (await trialPackageId()) != null;
  return (
    <AuthShell
      title={t.app.auth.loginTitle}
      subtitle={
        setup === "done" ? (
          <span className="text-brand-700">
            {t.app.auth.setupDone}
          </span>
        ) : undefined
      }
      footer={
        signupOpen ? (
          <>
            {t.app.auth.noAccount}{" "}
            <Link href="/signup" className="font-medium text-brand-700 hover:underline">
              {t.app.auth.createOne}
            </Link>
          </>
        ) : undefined
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
