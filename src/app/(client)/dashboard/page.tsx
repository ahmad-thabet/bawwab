import { requireUser } from "@/server/guards";

import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Your events</h1>
      <p className="mt-2 text-neutral-600">Signed in as {user.name}.</p>
      <SignOutButton />
    </main>
  );
}
