import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { isSignupEnabled, trialPackageId } from "@/server/services/signup";

import { SignupForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const open = (await isSignupEnabled()) && (await trialPackageId()) != null;
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start sending beautiful digital invitations."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {open ? (
        <SignupForm />
      ) : (
        <p className="mt-4 text-sm text-stone-500">
          Sign up is not open right now.
        </p>
      )}
    </AuthShell>
  );
}
