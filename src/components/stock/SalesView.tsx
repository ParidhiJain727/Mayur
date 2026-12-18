"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { jewelleryLabel } from "@/lib/jewellery";
import { formatWeight, formatNumber } from "@/lib/format";
import { sellProduct } from "@/server/stockActions";
import CashSplitFields from "@/components/CashSplitFields";
import UdhariForm from "@/components/stock/UdhariForm";
import UdhariRepaymentForm from "@/components/stock/UdhariRepaymentForm";
import {
  TagIcon,
  CoinsIcon,
  ScaleIcon,
  WalletIcon,
  MoneyInIcon,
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

export default function SalesView({
  goldStock,
  silverStock,
}: {
  goldStock: GoldStock[];
  silverStock: SilverStock[];
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  // Which form is showing: a cash Sale, an Udhari (credit) sale, or a repayment.
  const [mode, setMode] = useState<"SALE" | "UDHARI" | "REPAY">("SALE");

  const [metal, setMetal] = useState<"GOLD" | "SILVER">("GOLD");

  // Gold fields
  const [goldType, setGoldType] = useState("");
  const [quantity, setQuantity] = useState("");
  // Silver fields
  const [box, setBox] = useState("");
  const [weight, setWeight] = useState("");
  // Shared
  const [hardCash, setHardCash] = useState("");
  const [eMoney, setEMoney] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const goldAvail = goldStock.find((g) => g.type === goldType)?.quantity ?? null;
  const silverAvail = silverStock.find((s) => s.boxNumber === Number(box))?.weight ?? null;

  function switchMetal(next: "GOLD" | "SILVER") {
    setMetal(next);
    setFeedback(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const cash = Number(hardCash) || 0;
    const emoney = Number(eMoney) || 0;
    const amt = cash + emoney;
    if (cash < 0 || emoney < 0 || amt <= 0) {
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
    const res =
      metal === "GOLD"
        ? await sellProduct({
            metal: "GOLD",
            type: goldType,
            quantity: Math.trunc(Number(quantity)),
            hardCash: cash,
            eMoney: emoney,
          })
        : await sellProduct({
            metal: "SILVER",
            boxNumber: Math.trunc(Number(box)),
            weight: Number(weight),
            hardCash: cash,
            eMoney: emoney,
          });
    setSaving(false);

    if (res.ok) {
      setFeedback({
        ok: true,
        message: metal === "GOLD" ? t("stock.goldSold") : t("stock.silverSold"),
      });
      setGoldType("");
      setQuantity("");
      setBox("");
      setWeight("");
      setHardCash("");
      setEMoney("");
      router.refresh();
    } else {
      setFeedback({
        ok: false,
        message: res.error.startsWith("stock.") ? t(res.error) : t("stock.errGeneric"),
      });
    }
  }

  const noStockForMetal =
    (metal === "GOLD" && goldStock.length === 0) ||
    (metal === "SILVER" && silverStock.length === 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-rose-600 text-white shadow-sm">
          <TagIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("stock.salesTitle")}</h1>
          <p className="text-sm text-gray-500">
            {mode === "SALE"
              ? t("stock.salesSubtitle")
              : mode === "UDHARI"
                ? t("udhari.subtitle")
                : t("udhari.repaySubtitle")}
          </p>
        </div>
      </div>

      {/* Sale / Udhari / Repayment toggle */}
      <div className="grid grid-cols-3 gap-2">
        <ModeTab
          active={mode === "SALE"}
          onClick={() => setMode("SALE")}
          Icon={TagIcon}
          label={t("stock.sellButton")}
        />
        <ModeTab
          active={mode === "UDHARI"}
          onClick={() => setMode("UDHARI")}
          Icon={WalletIcon}
          label={t("udhari.button")}
        />
        <ModeTab
          active={mode === "REPAY"}
          onClick={() => setMode("REPAY")}
          Icon={MoneyInIcon}
          label={t("udhari.repayButton")}
        />
      </div>

      {mode === "UDHARI" ? (
        <UdhariForm goldStock={goldStock} silverStock={silverStock} />
      ) : mode === "REPAY" ? (
        <UdhariRepaymentForm />
      ) : (
      <form onSubmit={onSubmit} className="card space-y-5 p-5">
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

        {/* Hard cash + e-money (shared) */}
        <div>
          <CashSplitFields
            hardCash={hardCash}
            eMoney={eMoney}
            onHardCash={setHardCash}
            onEMoney={setEMoney}
          />
          <p className="mt-1 text-xs text-gray-400">{t("stock.moneyInHint")}</p>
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
            {saving ? t("stock.selling") : t("stock.sellButton")}
          </button>
        </div>
      </form>
      )}
    </div>
  );
}

function ModeTab({
  active,
  onClick,
  Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  Icon: React.ComponentType<{ width?: number; height?: number }>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${
        active
          ? "border-rose-400 bg-rose-50 text-rose-700"
          : "border-[var(--border)] bg-white text-gray-500 hover:bg-gray-50"
      }`}
    >
      <Icon width={18} height={18} />
      {label}
    </button>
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
