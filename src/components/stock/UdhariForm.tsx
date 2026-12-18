"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { jewelleryLabel } from "@/lib/jewellery";
import { formatWeight, formatNumber, formatINR } from "@/lib/format";
import { sellUdhari } from "@/server/stockActions";
import CustomerTypeahead, {
  type CustomerResult,
} from "@/components/CustomerTypeahead";
import {
  TagIcon,
  CoinsIcon,
  ScaleIcon,
  WalletIcon,
  OnlinePayIcon,
  CheckCircle,
} from "@/components/Icons";

interface GoldStock {
  type: string;
  quantity: number;
}
interface SilverStock {
  boxNumber: number;
  weight: number;
}

export default function UdhariForm({
  goldStock,
  silverStock,
}: {
  goldStock: GoldStock[];
  silverStock: SilverStock[];
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  // Customer
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [rentId, setRentId] = useState("");

  const [metal, setMetal] = useState<"GOLD" | "SILVER">("GOLD");
  // Gold fields
  const [goldType, setGoldType] = useState("");
  const [quantity, setQuantity] = useState("");
  // Silver fields
  const [box, setBox] = useState("");
  const [weight, setWeight] = useState("");
  // Money split
  const [hardCash, setHardCash] = useState("");
  const [eMoney, setEMoney] = useState("");
  const [udhari, setUdhari] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const goldAvail = goldStock.find((g) => g.type === goldType)?.quantity ?? null;
  const silverAvail =
    silverStock.find((s) => s.boxNumber === Number(box))?.weight ?? null;

  const cash = Number(hardCash) || 0;
  const emoney = Number(eMoney) || 0;
  const owed = Number(udhari) || 0;
  const saleValue = cash + emoney + owed;

  function switchMetal(next: "GOLD" | "SILVER") {
    setMetal(next);
    setFeedback(null);
  }

  async function onSelectCustomer(c: CustomerResult) {
    setCustomerName(c.name);
    setCustomerId(c.id);
    // Auto-fill the next rent id (a, b, c…) from this customer's existing udhari.
    try {
      const res = await fetch(`/api/customers/${c.id}/udhari`);
      const data = await res.json();
      if (data?.nextId) setRentId(data.nextId);
    } catch {
      /* leave rent id as-is on failure */
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!customerName.trim()) {
      return setFeedback({ ok: false, message: t("mo.errCustomer") });
    }
    if (cash < 0 || emoney < 0 || owed < 0 || saleValue <= 0) {
      return setFeedback({ ok: false, message: t("stock.errAmount") });
    }

    if (metal === "GOLD") {
      const qty = Math.trunc(Number(quantity));
      if (!goldType) return setFeedback({ ok: false, message: t("stock.errType") });
      if (!Number.isFinite(qty) || qty <= 0) {
        return setFeedback({ ok: false, message: t("stock.errQty") });
      }
      if (goldAvail !== null && qty > goldAvail) {
        return setFeedback({ ok: false, message: t("stock.errNotEnoughGold") });
      }
    } else {
      const boxNum = Math.trunc(Number(box));
      const w = Number(weight);
      if (!Number.isFinite(boxNum) || boxNum < 1 || boxNum > 100) {
        return setFeedback({ ok: false, message: t("stock.errBox") });
      }
      if (!Number.isFinite(w) || w <= 0) {
        return setFeedback({ ok: false, message: t("stock.errWeight") });
      }
      if (silverAvail !== null && w > silverAvail) {
        return setFeedback({ ok: false, message: t("stock.errNotEnoughSilver") });
      }
    }

    setSaving(true);
    const res = await sellUdhari({
      customerId,
      customerName: customerName.trim(),
      identifier: rentId.trim() || undefined,
      hardCash: cash,
      eMoney: emoney,
      udhari: owed,
      metal,
      ...(metal === "GOLD"
        ? { type: goldType, quantity: Math.trunc(Number(quantity)) }
        : { boxNumber: Math.trunc(Number(box)), weight: Number(weight) }),
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ ok: true, message: t("udhari.success") });
      setCustomerName("");
      setCustomerId(null);
      setRentId("");
      setGoldType("");
      setQuantity("");
      setBox("");
      setWeight("");
      setHardCash("");
      setEMoney("");
      setUdhari("");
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

  const noStockForMetal =
    (metal === "GOLD" && goldStock.length === 0) ||
    (metal === "SILVER" && silverStock.length === 0);

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-5">
      {/* Customer + rent id */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CustomerTypeahead
          label={t("udhari.customer")}
          hint={t("udhari.customerHint")}
          name={customerName}
          onNameChange={(v) => {
            setCustomerName(v);
            setCustomerId(null);
            // Unknown/new customer starts fresh at rent id "a".
            setRentId("a");
          }}
          onSelect={onSelectCustomer}
          selectedId={customerId}
          required
        />
        <div>
          <label className="label">{t("udhari.rentId")}</label>
          <input
            className="field uppercase"
            value={rentId}
            onChange={(e) => setRentId(e.target.value)}
            maxLength={3}
            placeholder="a"
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-gray-400">{t("udhari.rentIdHint")}</p>
        </div>
      </div>

      {/* Metal toggle */}
      <div>
        <label className="label">{t("stock.sellMetal")}</label>
        <div className="grid grid-cols-2 gap-2">
          <MetalOption
            active={metal === "GOLD"}
            onClick={() => switchMetal("GOLD")}
            label={t("stock.sellGold")}
            Icon={CoinsIcon}
            activeClass="border-amber-400 bg-amber-50 text-amber-700"
          />
          <MetalOption
            active={metal === "SILVER"}
            onClick={() => switchMetal("SILVER")}
            label={t("stock.sellSilver")}
            Icon={ScaleIcon}
            activeClass="border-slate-400 bg-slate-100 text-slate-700"
          />
        </div>
      </div>

      {noStockForMetal && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
          {metal === "GOLD" ? t("stock.noGoldToSell") : t("stock.noSilverToSell")}
        </div>
      )}

      {/* Gold fields */}
      {metal === "GOLD" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("stock.fieldType")}</label>
            <select
              className="field"
              value={goldType}
              onChange={(e) => setGoldType(e.target.value)}
            >
              <option value="">{t("stock.selectType")}</option>
              {goldStock.map((g) => (
                <option key={g.type} value={g.type}>
                  {jewelleryLabel(g.type, lang)} ({formatNumber(g.quantity)})
                </option>
              ))}
            </select>
            {goldAvail !== null && (
              <p className="mt-1 text-xs text-gray-400">
                {t("stock.available")}: {formatNumber(goldAvail)} {t("stock.pieces")}
              </p>
            )}
          </div>
          <div>
            <label className="label">{t("stock.fieldQty")}</label>
            <input
              className="field text-lg font-semibold"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              inputMode="numeric"
              placeholder="0"
            />
          </div>
        </div>
      )}

      {/* Silver fields */}
      {metal === "SILVER" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{t("stock.fieldBox")}</label>
            <select
              className="field"
              value={box}
              onChange={(e) => setBox(e.target.value)}
            >
              <option value="">{t("stock.selectBox")}</option>
              {silverStock.map((s) => (
                <option key={s.boxNumber} value={s.boxNumber}>
                  {t("stock.box")} {s.boxNumber} ({formatWeight(s.weight)})
                </option>
              ))}
            </select>
            {silverAvail !== null && (
              <p className="mt-1 text-xs text-gray-400">
                {t("stock.available")}: {formatWeight(silverAvail)}
              </p>
            )}
          </div>
          <div>
            <label className="label">{t("stock.fieldWeight")}</label>
            <input
              className="field text-lg font-semibold"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              inputMode="decimal"
              placeholder="0.000"
            />
          </div>
        </div>
      )}

      {/* Hard cash + e-money + udhari */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
        <div>
          <label className="label flex items-center gap-1.5">
            <WalletIcon width={14} height={14} className="text-rose-500" />
            {t("udhari.field")}
          </label>
          <input
            className="field text-lg font-semibold"
            value={udhari}
            onChange={(e) => setUdhari(e.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </div>
      </div>

      <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium text-gray-500">{t("udhari.saleValue")}</span>
          <span className="font-bold text-gray-800">{formatINR(saleValue)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="font-medium text-gray-500">{t("udhari.pending")}</span>
          <span className="font-bold text-rose-600">{formatINR(owed)}</span>
        </div>
        <p className="mt-1.5 text-xs text-gray-400">{t("udhari.hint")}</p>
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
          disabled={saving || noStockForMetal}
        >
          <TagIcon width={16} height={16} />
          {saving ? t("udhari.saving") : t("udhari.submit")}
        </button>
      </div>
    </form>
  );
}

function MetalOption({
  active,
  onClick,
  label,
  Icon,
  activeClass,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  Icon: React.ComponentType<{ width?: number; height?: number }>;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
        active
          ? activeClass
          : "border-[var(--border)] bg-white text-gray-500 hover:bg-gray-50"
      }`}
    >
      <Icon width={18} height={18} />
      {label}
    </button>
  );
}
