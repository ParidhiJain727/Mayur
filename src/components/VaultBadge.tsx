"use client";

import { useI18n } from "@/i18n/provider";

/** Where an active collateral physically is: in the shop's vault, or re-pledged to a financier. */
export default function VaultBadge({ withFinancier }: { withFinancier: boolean }) {
  const { t } = useI18n();
  return withFinancier ? (
    <span className="chip bg-orange-100 text-orange-800">
      <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
      {t("fin.withFinancier")}
    </span>
  ) : (
    <span className="chip bg-sky-50 text-sky-700">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      {t("fin.inVault")}
    </span>
  );
}
