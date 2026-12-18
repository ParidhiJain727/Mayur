"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, todayInputValue } from "@/lib/format";
import { recordVyapariPayment } from "@/server/vyapariActions";
import {
  MoneyOutIcon,
  CoinsIcon,
  ScaleIcon,
  CheckCircle,
  UsersIcon,
} from "@/components/Icons";

export default function VyapariPaymentForm({
  dealerNames,
}: {
  dealerNames: string[];
}) {
  const { t } = useI18n();
  const router = useRouter();

  const [dealerName, setDealerName] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [amount, setAmount] = useState("");
  const [fineGold, setFineGold] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const amt = Number(amount) || 0;
  const fine = Number(fineGold) || 0;
  const atLeastOne = amt > 0 || fine > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!dealerName.trim()) {
      return setFeedback({ ok: false, message: t("vyapari.errDealer") });
    }
    if (!atLeastOne) {
      return setFeedback({ ok: false, message: t("vyapari.errPayAtLeastOne") });
    }

    setSaving(true);
    const res = await recordVyapariPayment({
      dealerName: dealerName.trim(),
      date,
      amount: amt > 0 ? amt : null,
      fineGold: fine > 0 ? fine : null,
      note: note.trim() || undefined,
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ ok: true, message: t("vyapari.paymentSuccess") });
      setAmount("");
      setFineGold("");
      setNote("");
      router.refresh();
    } else {
      const known = res.error.startsWith("vyapari.") || res.error.startsWith("stock.");
      setFeedback({
        ok: false,
        message: known ? t(res.error) : t("stock.errGeneric"),
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-rose-600 text-white shadow-sm">
          <MoneyOutIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("vyapari.paymentTitle")}</h1>
          <p className="text-sm text-gray-500">{t("vyapari.paymentSubtitle")}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="card space-y-5 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label flex items-center gap-1.5">
              <UsersIcon width={14} height={14} className="text-gray-400" />
              {t("vyapari.dealerName")}
            </label>
            <input
              className="field"
              value={dealerName}
              onChange={(e) => setDealerName(e.target.value)}
              list="vyapari-dealer-names"
              placeholder={t("vyapari.dealerNamePlaceholder")}
              autoFocus
              required
            />
            <datalist id="vyapari-dealer-names">
              {dealerNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label">{t("vyapari.date")}</label>
            <input
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Amount and/or fine gold — either or both. */}
        <div className="rounded-xl bg-gray-50 p-4">
          <p className="mb-3 text-xs font-medium text-gray-500">
            {t("vyapari.payAtLeastOneHint")}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label flex items-center gap-1.5">
                <CoinsIcon width={14} height={14} className="text-emerald-500" />
                {t("vyapari.amount")}
              </label>
              <input
                className="field text-lg font-semibold"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <ScaleIcon width={14} height={14} className="text-amber-500" />
                {t("vyapari.fineGold")}
              </label>
              <input
                className="field text-lg font-semibold"
                value={fineGold}
                onChange={(e) => setFineGold(e.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
            </div>
          </div>
          {atLeastOne && (
            <div className="mt-3 space-y-1 text-sm font-semibold text-gray-700">
              {fine > 0 && (
                <p>
                  {t("vyapari.diaryOutHighlight")}:{" "}
                  <span className="text-rose-600">{formatWeight(fine)}</span>
                </p>
              )}
              {fine <= 0 && amt > 0 && (
                <p>
                  {t("vyapari.diaryOutHighlight")}:{" "}
                  <span className="text-rose-600">{formatINR(amt)}</span>
                </p>
              )}
              {amt > 0 && (
                <p className="text-xs font-medium text-gray-400">
                  {t("vyapari.dashboardOut")}: {formatINR(amt)}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="label">
            {t("common.note")}{" "}
            <span className="font-normal text-gray-400">({t("common.optional")})</span>
          </label>
          <input
            className="field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("vyapari.payNotePlaceholder")}
          />
        </div>

        {feedback &&
          (feedback.ok ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              <CheckCircle width={16} height={16} />
              {feedback.message}
            </div>
          ) : (
            <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {feedback.message}
            </div>
          ))}

        <div className="flex justify-end">
          <button type="submit" className="btn-danger" disabled={saving || !atLeastOne}>
            <MoneyOutIcon width={16} height={16} />
            {saving ? t("vyapari.saving") : t("vyapari.paymentSubmit")}
          </button>
        </div>
      </form>
    </div>
  );
}
