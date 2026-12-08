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
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold">Sign in to Bawwab</h1>
        {setup === "done" && (
          <p className="mt-2 text-sm text-green-700">
            Admin account created. You can sign in now.
          </p>
        )}
        <LoginForm />
        {signupOpen && (
          <p className="mt-4 text-center text-sm text-neutral-600">
            No account?{" "}
            <a href="/signup" className="underline">
              Create one
            </a>
          </p>
        )}
      </div>
    </main>
  );
}
