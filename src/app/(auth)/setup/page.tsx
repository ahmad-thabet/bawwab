import { adminExists } from "@/server/services/setup";

import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  // The page locks permanently once an admin exists (plan section 10).
  if (await adminExists()) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8">
        <p className="text-neutral-600">Setup is complete. This page is locked.</p>
      </main>
    );
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold">Set up Bawwab</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Create the first admin account. You need the setup token from your
          deployment environment.
        </p>
        <SetupForm />
      </div>
    </main>
  );
}
