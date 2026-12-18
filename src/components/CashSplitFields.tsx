"use client";

import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { CoinsIcon, OnlinePayIcon } from "@/components/Icons";

/**
 * Paired money-in inputs: hard cash + e-money (both default 0). The full amount
 * recorded is their sum; the e-money portion is mirrored as a money-out on the
 * dashboard so the physical-cash view stays balanced. Replaces the old
 * single-amount field + online toggle across the money-in, ushina and sales forms.
 */
export default function CashSplitFields({
  hardCash,
  eMoney,
  onHardCash,
  onEMoney,
}: {
  hardCash: string;
  eMoney: string;
  onHardCash: (v: string) => void;
  onEMoney: (v: string) => void;
}) {
  const { t } = useI18n();
  const total = (parseFloat(hardCash) || 0) + (parseFloat(eMoney) || 0);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label flex items-center gap-1.5">
            <CoinsIcon width={14} height={14} className="text-emerald-500" />
            {t("pay.hardCash")}
          </label>
          <input
            className="field text-lg font-semibold"
            value={hardCash}
            onChange={(e) => onHardCash(e.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </div>
        <div>
          <label className="label flex items-center gap-1.5">
            <OnlinePayIcon width={14} height={14} className="text-sky-500" />
            {t("pay.eMoney")}
          </label>
          <input
            className="field text-lg font-semibold"
            value={eMoney}
            onChange={(e) => onEMoney(e.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </div>
      </div>
      <p className="text-xs font-medium text-gray-500">
        {t("pay.total")}:{" "}
        <span className="font-bold text-gray-800">{formatINR(total)}</span>{" "}
        <span className="font-normal text-gray-400">· {t("pay.emoneyHint")}</span>
      </p>
    </div>
  );
}
