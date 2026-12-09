import { AuthShell } from "@/components/auth-shell";
import { adminExists } from "@/server/services/setup";

import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  // The page locks permanently once an admin exists (plan section 10).
  if (await adminExists()) {
    return (
      <AuthShell title="Setup complete">
        <p className="mt-2 text-sm text-stone-500">
          Setup is complete. This page is locked.
        </p>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Set up Bawwab"
      subtitle="Create the first admin account. You need the setup token from your deployment environment."
    >
      <SetupForm />
    </AuthShell>
  );
}
