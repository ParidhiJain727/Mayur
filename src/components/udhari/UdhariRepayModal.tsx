"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR, todayInputValue } from "@/lib/format";
import { recordUdhariRepayment } from "@/server/stockActions";
import {
  MoneyInIcon,
  CoinsIcon,
  OnlinePayIcon,
} from "@/components/Icons";

/**
 * Collect a repayment against one specific udhari sale. The customer and rent id
 * are already known here, so unlike the stock-page form there is nothing to pick.
 */
export default function UdhariRepayModal({
  customerId,
  identifier,
  customerName,
  outstanding,
  onClose,
}: {
  customerId: string;
  identifier: string;
  customerName: string;
  outstanding: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [hardCash, setHardCash] = useState("");
  const [eMoney, setEMoney] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cash = Number(hardCash) || 0;
  const emoney = Number(eMoney) || 0;
  const amount = cash + emoney;
  const valid = cash >= 0 && emoney >= 0 && amount > 0;
  // Overpaying is allowed — the excess is shown separately, pending floors at 0.
  const remaining = Math.max(0, outstanding - amount);
  const excess = Math.max(0, amount - outstanding);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (amount <= 0) return setError(t("stock.errAmount"));

    setSubmitting(true);
    const res = await recordUdhariRepayment({
      customerId,
      identifier,
      hardCash: cash,
      eMoney: emoney,
      date,
      note: note.trim() || undefined,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setSubmitting(false);
      const known =
        res.error.startsWith("stock.") ||
        res.error.startsWith("udhari.") ||
        res.error.startsWith("mo.");
      setError(known ? t(res.error) : t("stock.errGeneric"));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm"
        onClick={submitting ? undefined : onClose}
      />
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <MoneyInIcon />
          </span>
          <div>
            <h2 className="text-lg font-bold">{t("udhari.repayButton")}</h2>
            <p className="text-xs text-gray-500">{t("udhari.repaySubtitle")}</p>
          </div>
        </div>

        <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {t("udhari.repayBody", {
            id: identifier.toUpperCase(),
            name: customerName,
            amount: formatINR(outstanding),
          })}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label flex items-center gap-1.5">
              <CoinsIcon width={14} height={14} className="text-emerald-500" />
              {t("pay.hardCash")}
            </label>
            <input
              className="field text-lg font-semibold"
              value={hardCash}
              onChange={(e) => setHardCash(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              autoFocus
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
              onChange={(e) => setEMoney(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("adv.date")}</label>
            <input
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">
              {t("common.note")}{" "}
              <span className="font-normal text-gray-400">
                ({t("common.optional")})
              </span>
            </label>
            <input
              className="field"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-gray-50 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-500">{t("pay.total")}</span>
            <span className="font-bold text-emerald-600">+{formatINR(amount)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-medium text-gray-500">
              {t("udhari.afterRepay")}
            </span>
            <span className="font-bold text-rose-600">{formatINR(remaining)}</span>
          </div>
          {excess > 0 && (
            <div className="mt-1 flex items-center justify-between">
              <span className="font-medium text-amber-600">{t("udhari.overpay")}</span>
              <span className="font-bold text-amber-600">+{formatINR(excess)}</span>
            </div>
          )}
          <p className="mt-1.5 text-xs text-gray-400">{t("udhari.repayHint")}</p>
        </div>

        {error && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={onClose}
            disabled={submitting}
          >
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn-primary" disabled={submitting || !valid}>
            <MoneyInIcon width={16} height={16} />
            {submitting ? t("udhari.saving") : t("udhari.repaySubmit")}
          </button>
        </div>
      </form>
    </div>
  );
}
