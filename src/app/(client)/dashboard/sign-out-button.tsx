"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { buttonSecondary } from "@/components/ui";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
      }}
      className={buttonSecondary}
    >
      Sign out
    </button>
  );
}
