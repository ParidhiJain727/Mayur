"use client";

import { useI18n } from "@/i18n/provider";

/** Small "V" marking a vyapari (dealer) customer who took a girvi loan. */
export default function VyapariBadge() {
  const { t } = useI18n();
  return (
    <span
      title={t("vg.badgeTitle")}
      aria-label={t("vg.badgeTitle")}
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-[11px] font-bold text-white"
    >
      V
    </span>
  );
}
