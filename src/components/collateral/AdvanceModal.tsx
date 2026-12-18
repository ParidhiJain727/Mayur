"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { recordAdvance } from "@/server/actions";
import { formatINR, todayInputValue } from "@/lib/format";
import { WalletIcon, PlusIcon } from "@/components/Icons";

export default function AdvanceModal({
  collateralId,
  identifier,
  customerName,
  currentPrincipal,
  onClose,
}: {
  collateralId: string;
  identifier: string;
  customerName: string;
  currentPrincipal: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extra = parseFloat(amount);
  const extraValid = Number.isFinite(extra) && extra > 0;
  const newPrincipal = currentPrincipal + (extraValid ? extra : 0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!extraValid) {
      setError(t("mo.errAmount"));
      return;
    }
    setSubmitting(true);
    const res = await recordAdvance({
      collateralId,
      amount: extra,
      date,
      note: reason.trim() || undefined,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setSubmitting(false);
      setError(
        res.error?.startsWith("adv.") || res.error?.startsWith("mo.")
          ? t(res.error)
          : t("mo.errAmount")
      );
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
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <WalletIcon />
          </span>
          <div>
            <h2 className="text-lg font-bold">{t("adv.title")}</h2>
            <p className="text-xs text-gray-500">{t("adv.subtitle")}</p>
          </div>
        </div>

        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t("adv.body", { id: identifier.toUpperCase(), name: customerName })}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("adv.amount")}</label>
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
        </div>

        <div className="mt-4">
          <label className="label">
            {t("adv.reason")}{" "}
            <span className="font-normal text-gray-400">({t("common.optional")})</span>
          </label>
          <input
            className="field"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("adv.reasonPlaceholder")}
          />
        </div>

        {/* Principal preview */}
        <div className="mt-5 flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-sm">
          <div>
            <span className="text-gray-400">{t("adv.currentPrincipal")}</span>{" "}
            <span className="font-semibold text-gray-600">{formatINR(currentPrincipal)}</span>
          </div>
          <div>
            <span className="text-gray-400">{t("adv.newPrincipal")}</span>{" "}
            <span className="font-bold text-amber-600">{formatINR(newPrincipal)}</span>
          </div>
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
          <button type="submit" className="btn-primary" disabled={submitting || !extraValid}>
            <PlusIcon width={16} height={16} />
            {submitting ? t("adv.saving") : t("adv.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
