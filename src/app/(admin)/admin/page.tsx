import { requireAdmin } from "@/server/guards";

import { SignOutButton } from "../../(client)/dashboard/sign-out-button";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Admin</h1>
      <p className="mt-2 text-neutral-600">Signed in as {user.name} (admin).</p>
      <SignOutButton />
    </main>
  );
}
