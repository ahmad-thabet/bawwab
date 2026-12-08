import { isSignupEnabled, trialPackageId } from "@/server/services/signup";

import { SignupForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const open = (await isSignupEnabled()) && (await trialPackageId()) != null;
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold">Create your account</h1>
        {open ? (
          <SignupForm />
        ) : (
          <p className="mt-4 text-sm text-neutral-600">
            Sign up is not open right now.
          </p>
        )}
      </div>
    </main>
  );
}
