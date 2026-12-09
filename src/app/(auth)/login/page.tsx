import Link from "next/link";

import { AuthShell } from "@/components/auth-shell";
import { isSignupEnabled, trialPackageId } from "@/server/services/signup";

import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const { setup } = await searchParams;
  const signupOpen = (await isSignupEnabled()) && (await trialPackageId()) != null;
  return (
    <AuthShell
      title="Sign in to Bawwab"
      subtitle={
        setup === "done" ? (
          <span className="text-brand-700">
            Admin account created. You can sign in now.
          </span>
        ) : undefined
      }
      footer={
        signupOpen ? (
          <>
            No account?{" "}
            <Link href="/signup" className="font-medium text-brand-700 hover:underline">
              Create one
            </Link>
          </>
        ) : undefined
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
