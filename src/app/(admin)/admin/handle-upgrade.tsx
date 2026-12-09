"use client";

import { useI18n } from "@/i18n/provider";
import { buttonSecondary, buttonSmall } from "@/components/ui";

import { handleUpgradeAction } from "./actions";

export function HandleUpgrade({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <button type="button" className={`${buttonSecondary} ${buttonSmall}`} onClick={() => handleUpgradeAction(id)}>
      {t.app.operator.markHandled}
    </button>
  );
}
