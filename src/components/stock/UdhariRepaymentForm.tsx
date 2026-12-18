"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { recordUdhariRepayment } from "@/server/stockActions";
import CustomerTypeahead, {
  type CustomerResult,
} from "@/components/CustomerTypeahead";
import {
  MoneyInIcon,
  CoinsIcon,
  OnlinePayIcon,
  CheckCircle,
} from "@/components/Icons";

interface Ongoing {
  id: string;
  identifier: string;
  outstanding: number;
}

export default function UdhariRepaymentForm() {
  const { t } = useI18n();
  const router = useRouter();

  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [ongoing, setOngoing] = useState<Ongoing[]>([]);
  const [rentId, setRentId] = useState("");
  const [hardCash, setHardCash] = useState("");
  const [eMoney, setEMoney] = useState("");

  const [loadingSales, setLoadingSales] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const selected = ongoing.find((o) => o.identifier === rentId) ?? null;
  const cash = Number(hardCash) || 0;
  const emoney = Number(eMoney) || 0;
  const amount = cash + emoney;

  async function onSelectCustomer(c: CustomerResult) {
    setCustomerName(c.name);
    setCustomerId(c.id);
    setRentId("");
    setOngoing([]);
    setFeedback(null);
    setLoadingSales(true);
    try {
      const res = await fetch(`/api/customers/${c.id}/udhari`);
      const data = await res.json();
      const list: Ongoing[] = data?.ongoing ?? [];
      setOngoing(list);
      if (list.length > 0) setRentId(list[0].identifier);
    } catch {
      setOngoing([]);
    } finally {
      setLoadingSales(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!customerId) {
      return setFeedback({ ok: false, message: t("udhari.errPickCustomer") });
    }
    if (!rentId || !selected) {
      return setFeedback({ ok: false, message: t("udhari.errPickSale") });
    }
    if (cash < 0 || emoney < 0 || amount <= 0) {
      return setFeedback({ ok: false, message: t("stock.errAmount") });
    }

    setSaving(true);
    const res = await recordUdhariRepayment({
      customerId,
      identifier: rentId,
      hardCash: cash,
      eMoney: emoney,
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ ok: true, message: t("udhari.repaySuccess") });
      setHardCash("");
      setEMoney("");
      // Refresh the customer's ongoing balances.
      onSelectCustomer({ id: customerId, name: customerName } as CustomerResult);
      router.refresh();
    } else {
      const known =
        res.error.startsWith("stock.") ||
        res.error.startsWith("udhari.") ||
        res.error.startsWith("mo.");
      setFeedback({
        ok: false,
        message: known ? t(res.error) : t("stock.errGeneric"),
      });
    }
  }

  const noOngoing = customerId !== null && !loadingSales && ongoing.length === 0;

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CustomerTypeahead
          label={t("udhari.customer")}
          hint={t("udhari.repayCustomerHint")}
          name={customerName}
          onNameChange={(v) => {
            setCustomerName(v);
            setCustomerId(null);
            setOngoing([]);
            setRentId("");
          }}
          onSelect={onSelectCustomer}
          selectedId={customerId}
          required
        />
        <div>
          <label className="label">{t("udhari.rentId")}</label>
          <select
            className="field"
            value={rentId}
            onChange={(e) => setRentId(e.target.value)}
            disabled={ongoing.length === 0}
          >
            {ongoing.length === 0 ? (
              <option value="">{t("udhari.selectSale")}</option>
            ) : (
              ongoing.map((o) => (
                <option key={o.id} value={o.identifier}>
                  {o.identifier.toUpperCase()} ·{" "}
                  {o.outstanding > 0
                    ? `${t("udhari.pending")} ${formatINR(o.outstanding)}`
                    : t("udhari.fullyPaid")}
                </option>
              ))
            )}
          </select>
          {selected && (
            <p className="mt-1 text-xs text-gray-400">
              {t("udhari.pending")}: {formatINR(selected.outstanding)}
              {selected.outstanding <= 0 && ` · ${t("udhari.awaitingReleaseHint")}`}
            </p>
          )}
        </div>
      </div>

      {noOngoing && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
          {t("udhari.noOngoing")}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

      <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium text-gray-500">{t("pay.total")}</span>
          <span className="font-bold text-emerald-600">+{formatINR(amount)}</span>
        </div>
        {selected && amount > selected.outstanding + 1e-6 && (
          <div className="mt-1 flex items-center justify-between">
            <span className="font-medium text-amber-600">{t("udhari.overpay")}</span>
            <span className="font-bold text-amber-600">
              +{formatINR(amount - selected.outstanding)}
            </span>
          </div>
        )}
        <p className="mt-1.5 text-xs text-gray-400">{t("udhari.repayHint")}</p>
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
        <button
          type="submit"
          className="btn-primary"
          disabled={saving || ongoing.length === 0}
        >
          <MoneyInIcon width={16} height={16} />
          {saving ? t("udhari.saving") : t("udhari.repaySubmit")}
        </button>
      </div>
    </form>
  );
}
