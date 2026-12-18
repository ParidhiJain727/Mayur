"use client";

import { useI18n } from "@/i18n/provider";
import { CheckCircle } from "@/components/Icons";

export default function StatusBadge({ status }: { status: "ACTIVE" | "SETTLED" }) {
  const { t } = useI18n();
  if (status === "SETTLED") {
    return (
      <span className="chip bg-emerald-50 text-emerald-700">
        <CheckCircle width={13} height={13} />
        {t("status.settled")}
      </span>
    );
  }
  return (
    <span className="chip bg-amber-50 text-amber-700">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      {t("status.active")}
    </span>
  );
}
