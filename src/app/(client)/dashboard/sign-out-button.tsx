"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
      }}
      className="mt-6 rounded-md border border-neutral-300 px-3 py-2 text-sm"
    >
      Sign out
    </button>
  );
}
