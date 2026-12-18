"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { recordMiscTransaction } from "@/server/actions";
import { MoneyInIcon, MoneyOutIcon } from "@/components/Icons";

/**
 * Quick capture of a one-off miscellaneous cash movement (money + optional note)
 * straight from the dashboard. `direction` fixes whether it's a money-in or
 * money-out; the entry is standalone and not tied to any profile.
 */
export default function MiscTransactionModal({
  direction,
  onClose,
}: {
  direction: "IN" | "OUT";
  onClose: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isIn = direction === "IN";
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!valid) return setError(t("mo.errAmount"));

    setSubmitting(true);
    const res = await recordMiscTransaction({
      direction,
      amount: value,
      note: note.trim() || undefined,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setSubmitting(false);
      setError(res.error === "mo.errAmount" ? t("mo.errAmount") : t("stock.errGeneric"));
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
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-3">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-xl ${
              isIn ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
            }`}
          >
            {isIn ? <MoneyInIcon /> : <MoneyOutIcon />}
          </span>
          <div>
            <h2 className="text-lg font-bold">
              {isIn ? t("misc.addIn") : t("misc.addOut")}
            </h2>
            <p className="text-xs text-gray-500">{t("misc.subtitle")}</p>
          </div>
        </div>

        <div>
          <label className="label">{t("misc.amount")}</label>
          <input
            className="field text-lg font-semibold"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            autoFocus
            required
          />
        </div>

        <div className="mt-4">
          <label className="label">
            {t("common.note")}{" "}
            <span className="font-normal text-gray-400">({t("common.optional")})</span>
          </label>
          <input
            className="field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("misc.notePlaceholder")}
          />
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-sm">
          <span className="font-medium text-gray-500">{t("pay.total")}</span>
          <span className={`font-bold ${isIn ? "text-emerald-600" : "text-rose-600"}`}>
            {isIn ? "+" : "−"}
            {formatINR(valid ? value : 0)}
          </span>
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
          <button
            type="submit"
            className={isIn ? "btn-success" : "btn-danger"}
            disabled={submitting || !valid}
          >
            {isIn ? <MoneyInIcon width={16} height={16} /> : <MoneyOutIcon width={16} height={16} />}
            {submitting ? t("misc.saving") : t("misc.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
