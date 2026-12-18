"use client";

import { useI18n } from "@/i18n/provider";

export type Kind = "all" | "customers" | "vyaparis";

/** All / Customers only / Vyaparis only. */
export default function KindToggle({ kind, onChange }: { kind: Kind; onChange: (k: Kind) => void }) {
  const { t } = useI18n();
  const b = (k: Kind, label: string) => (
    <button
      type="button"
      onClick={() => onChange(k)}
      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
        kind === k ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex rounded-lg border border-[var(--border)] bg-white p-0.5">
      {b("all", t("cust.kAll"))}
      {b("customers", t("cust.kCustomers"))}
      {b("vyaparis", t("cust.kVyaparis"))}
    </div>
  );
}
