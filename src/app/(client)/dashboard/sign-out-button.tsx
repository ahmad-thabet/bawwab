"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { useI18n } from "@/i18n/provider";
import { buttonSecondary } from "@/components/ui";

export function SignOutButton() {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/login");
      }}
      className={buttonSecondary}
    >
      {t.app.common.signOut}
    </button>
  );
}
