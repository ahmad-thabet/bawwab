import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { getT } from "@/i18n/server";
import { isSignupEnabled, trialPackageId } from "@/server/services/signup";

import { SignupForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const { t } = await getT();
  const open = (await isSignupEnabled()) && (await trialPackageId()) != null;
  return (
    <AuthShell
      title={t.app.auth.signupTitle}
      subtitle={t.app.auth.signupSubtitle}
      footer={
        <>
          {t.app.auth.haveAccount}{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            {t.app.auth.signIn}
          </Link>
        </>
      }
    >
      {open ? (
        <SignupForm />
      ) : (
        <p className="mt-4 text-sm text-stone-500">
          {t.app.auth.signupClosed}
        </p>
      )}
    </AuthShell>
  );
}
