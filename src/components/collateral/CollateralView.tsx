"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, formatDateIN, loanMonthInfo } from "@/lib/format";
import { formatMonths } from "@/lib/interestPeriods";
import { DateText } from "@/components/DateText";
import { jewelleryLabel } from "@/lib/jewellery";
import StatusBadge from "@/components/StatusBadge";
import VaultBadge from "@/components/VaultBadge";
import SettleModal from "@/components/collateral/SettleModal";
import AdvanceModal from "@/components/collateral/AdvanceModal";
import { LoanEditButton, ItemsEditButton } from "@/components/edit/LoanEdit";
import { TxnEditButton } from "@/components/edit/TxnEdit";
import {
  ArrowLeft,
  MoneyInIcon,
  LockIcon,
  WalletIcon,
  PercentIcon,
  CoinsIcon,
  CheckCircle,
  PlusIcon,
  CalendarIcon,
  HourglassIcon,
} from "@/components/Icons";

interface Item {
  id: string;
  metal: "GOLD" | "SILVER";
  type: string;
  weight: number | null;
  purity?: number | null;
  quantity: number;
  note: string | null;
}
interface Txn {
  id: string;
  type: "INTEREST" | "MUDDAL" | "TOPUP";
  amount: number;
  eMoney?: number;
  date: string | Date;
  note: string | null;
  months?: number | null;
  periods?: number | null;
  periodsPerMonth?: number | null;
  interestRate?: number | null;
}
interface Detail {
  id: string;
  identifier: string;
  customerId: string;
  customerName: string;
  isVyapari?: boolean;
  amountLended: number;
  originalPrincipal: number;
  advancesTotal: number;
  interestRate?: number | null;
  note?: string | null;
  goldWeight: number;
  silverWeight: number;
  borrowingDate: string | Date;
  status: "ACTIVE" | "SETTLED";
  settledAt: string | Date | null;
  settledBy: string | null;
  signatureData: string | null;
  settlementPhoto?: string | null;
  withFinancier?: { ticketId: string; financierName: string; itemNo: number } | null;
  loanProof?: {
    idProofPhoto: string | null;
    customerPhoto: string | null;
    signature: string | null;
  } | null;
  interestPaid: number;
  principalPaid: number;
  outstanding: number;
  totalReceived: number;
  interestMonthsPaid?: number;
  items: Item[];
  transactions: Txn[];
}

export default function CollateralView({ detail }: { detail: Detail }) {
  const { t, lang } = useI18n();
  const [settleOpen, setSettleOpen] = useState(false);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  // Fine = pure metal grams (weight x purity%) over items that have both.
  const fineOf = (metal: "GOLD" | "SILVER") =>
    detail.items
      .filter((it) => it.metal === metal && it.weight && it.purity != null)
      .reduce((s, it) => s + ((it.weight as number) * (it.purity as number)) / 100, 0);
  const goldFine = fineOf("GOLD");
  const silverFine = fineOf("SILVER");
  // Loan month currently running (frozen at the settlement date once settled).
  const months = loanMonthInfo(
    detail.borrowingDate,
    detail.status === "SETTLED" && detail.settledAt ? detail.settledAt : new Date()
  );

  const moneyInHref = `/money-in${detail.isVyapari ? "/vyapari" : ""}?customerId=${detail.customerId}&collateralId=${detail.id}&name=${encodeURIComponent(
    detail.customerName
  )}`;

  return (
    <div className="space-y-6">
      <Link
        href={`/customers/${detail.customerId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft width={16} height={16} />
        {detail.customerName}
      </Link>

      {/* Header */}
      <div className="card relative p-6 sm:pr-14">
        <LoanEditButton
          loan={{
            id: detail.id,
            identifier: detail.identifier,
            customerName: detail.customerName,
            borrowingDate: detail.borrowingDate,
            amountLended: detail.amountLended,
            advancesTotal: detail.advancesTotal,
            interestRate: detail.interestRate ?? null,
            note: detail.note ?? null,
          }}
        />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-900 text-2xl font-bold uppercase text-white">
              {detail.identifier}
            </span>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold">{formatINR(detail.amountLended)}</h1>
                <StatusBadge status={detail.status} />
                {detail.status === "ACTIVE" && <VaultBadge withFinancier={!!detail.withFinancier} />}
              </div>
              <p className="mt-1 text-sm text-gray-500">
                <Link
                  href={`/customers/${detail.customerId}`}
                  className="font-medium text-gray-700 hover:underline"
                >
                  {detail.customerName}
                </Link>{" "}
                · {t("col.lentOn")} <DateText value={detail.borrowingDate} />
                {detail.interestRate != null && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-600">
                    {t("col.interestRate")} {detail.interestRate}% {t("col.perMonth")}
                  </span>
                )}
              </p>
              {detail.note && (
                <p className="mt-1 text-sm italic text-gray-500">
                  <span className="not-italic font-medium text-gray-600">{t("col.note")}:</span>{" "}
                  {detail.note}
                </p>
              )}
            </div>
          </div>
          {detail.status === "ACTIVE" && (
            <div className="flex flex-wrap gap-2">
              <Link href={moneyInHref} className="btn-primary">
                <MoneyInIcon width={16} height={16} />
                {t("col.addPayment")}
              </Link>
              <button className="btn-dark" onClick={() => setAdvanceOpen(true)}>
                <PlusIcon width={16} height={16} />
                {t("col.addExtra")}
              </button>
              {detail.withFinancier ? (
                <Link
                  href="/financier"
                  className="btn-ghost border border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100"
                  title={t("fin.lockedHint")}
                >
                  <LockIcon width={16} height={16} />
                  {t("fin.lockedButton", {
                    name: detail.withFinancier.financierName,
                    no: detail.withFinancier.itemNo,
                  })}
                </Link>
              ) : (
                <button className="btn-danger" onClick={() => setSettleOpen(true)}>
                  <LockIcon width={16} height={16} />
                  {t("col.settle")}
                </button>
              )}
            </div>
          )}
        </div>

        {detail.status === "SETTLED" && (
          <div className="mt-5 flex flex-col gap-4 rounded-xl bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle width={22} height={22} className="text-emerald-600" />
              <div className="text-sm">
                <div className="font-semibold text-emerald-800">{t("settle.success")}</div>
                <div className="text-emerald-700">
                  {t("col.settledOn")} <DateText value={detail.settledAt} />
                  {detail.settledBy ? ` · ${t("col.settledBy")} ${detail.settledBy}` : ""}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {detail.settlementPhoto && (
                <div className="rounded-lg border border-emerald-200 bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={detail.settlementPhoto}
                    alt={t("camera.photoAlt")}
                    className="h-24 w-24 rounded object-cover"
                  />
                </div>
              )}
              {detail.signatureData && (
                <div className="rounded-lg border border-emerald-200 bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={detail.signatureData}
                    alt="signature"
                    className="h-16 w-auto"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Customer ID proof, photo & signature captured at Money Out */}
      {detail.loanProof &&
        (detail.loanProof.idProofPhoto || detail.loanProof.customerPhoto || detail.loanProof.signature) && (
          <div className="card p-5">
            <h2 className="mb-3 text-base font-bold">{t("col.loanProofTitle")}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(
                [
                  ["idProofPhoto", "mo.idProof", false],
                  ["customerPhoto", "mo.customerPhoto", false],
                  ["signature", "mo.customerSignature", true],
                ] as const
              ).map(([key, label, isSig]) => {
                const src = detail.loanProof?.[key];
                if (!src) return null;
                return (
                  <figure key={key}>
                    <figcaption className="mb-1.5 text-xs font-semibold text-gray-600">
                      {t(label)}
                    </figcaption>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={t(label)}
                      className={`w-full rounded-xl border border-[var(--border)] bg-white ${
                        isSig ? "h-40 object-contain p-2" : "aspect-[4/3] object-cover"
                      }`}
                    />
                  </figure>
                );
              })}
            </div>
          </div>
        )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <SmallStat
          label={t("col.principal")}
          value={formatINR(detail.amountLended)}
          Icon={WalletIcon}
          tone="text-gray-900"
          sub={
            detail.advancesTotal > 0
              ? `${formatINR(detail.originalPrincipal)} + ${formatINR(
                  detail.advancesTotal
                )} ${t("col.extraAdvanced").toLowerCase()}`
              : undefined
          }
        />
        <SmallStat
          label={t("col.interestPaid")}
          value={formatINR(detail.interestPaid)}
          Icon={PercentIcon}
          tone="text-violet-600"
        />
        <SmallStat
          label={t("col.principalPaid")}
          value={formatINR(detail.principalPaid)}
          Icon={CoinsIcon}
          tone="text-emerald-600"
        />
        <SmallStat
          label={t("col.outstanding")}
          value={formatINR(detail.outstanding)}
          Icon={WalletIcon}
          tone="text-amber-600"
        />
        <SmallStat
          label={t("col.totalMonths")}
          value={String(months.month)}
          Icon={CalendarIcon}
          tone="text-blue-600"
          sub={`${t(
            detail.status === "SETTLED" ? "col.lastMonth" : "col.runningMonth"
          )}: ${formatDateIN(months.start)} → ${formatDateIN(months.end)}`}
        />
        <SmallStat
          label={t("col.outstandingMonths")}
          value={formatMonths(months.month - (detail.interestMonthsPaid ?? 0))}
          Icon={HourglassIcon}
          tone="text-rose-600"
          sub={`${t("col.interestMonthsPaid")}: ${formatMonths(detail.interestMonthsPaid ?? 0)}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Items held */}
        <div className="card relative p-5 lg:col-span-2">
          <ItemsEditButton
            collateralId={detail.id}
            identifier={detail.identifier}
            customerName={detail.customerName}
            goldWeight={detail.goldWeight}
            silverWeight={detail.silverWeight}
            items={detail.items.map((it) => ({
              metal: it.metal,
              type: it.type,
              weight: it.weight,
              purity: it.purity ?? null,
              quantity: it.quantity,
              note: it.note,
            }))}
          />
          <h2 className="mb-4 text-base font-bold">{t("col.items")}</h2>
          {detail.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">{t("col.noItems")}</p>
          ) : (
            <ul className="space-y-2">
              {detail.items.map((it) => (
                <li
                  key={it.id}
                  className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5"
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      it.metal === "GOLD" ? "bg-amber-400" : "bg-slate-400"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {jewelleryLabel(it.type, lang)}
                    </span>
                    <span className="text-xs text-gray-400">
                      {t(it.metal === "GOLD" ? "metal.gold" : "metal.silver")}
                      {it.quantity > 1 ? ` · ${t("col.qty")} ${it.quantity}` : ""}
                      {it.purity != null ? ` · ${t("col.purity")} ${it.purity}%` : ""}
                    </span>
                  </span>
                  {it.weight ? (
                    <span className="text-sm font-semibold text-gray-600">
                      {formatWeight(it.weight)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex gap-4 border-t border-[var(--border)] pt-4 text-sm">
            <div>
              <span className="text-amber-500">●</span>{" "}
              <span className="font-semibold">{formatWeight(detail.goldWeight)}</span>{" "}
              <span className="text-gray-400">{t("col.gold")}</span>
              {goldFine > 0 && (
                <span className="ml-1 text-xs text-gray-500">
                  · {t("col.fine")} <span className="font-semibold">{formatWeight(goldFine)}</span>
                </span>
              )}
            </div>
            <div>
              <span className="text-slate-400">●</span>{" "}
              <span className="font-semibold">{formatWeight(detail.silverWeight)}</span>{" "}
              <span className="text-gray-400">{t("col.silver")}</span>
              {silverFine > 0 && (
                <span className="ml-1 text-xs text-gray-500">
                  · {t("col.fine")} <span className="font-semibold">{formatWeight(silverFine)}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Transaction logs */}
        <div className="card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">{t("col.logs")}</h2>
            <span className="text-xs text-gray-400">
              {t("col.totalPaid")}: {formatINR(detail.totalReceived)}
            </span>
          </div>
          {detail.transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">{t("col.noLogs")}</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {detail.transactions.map((tx) => {
                const isTopup = tx.type === "TOPUP";
                const chipCls = isTopup
                  ? "bg-amber-50 text-amber-700"
                  : tx.type === "INTEREST"
                    ? "bg-violet-50 text-violet-700"
                    : "bg-emerald-50 text-emerald-700";
                const chipLabel = isTopup
                  ? t("txn.topup")
                  : t(tx.type === "INTEREST" ? "txn.interest" : "txn.muddal");
                return (
                  <li key={tx.id} className="flex items-center gap-3 py-3">
                    <span className={`chip ${chipCls}`}>{chipLabel}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-gray-700">
                        <DateText value={tx.date} />
                      </span>
                      {tx.type === "INTEREST" && (tx.months || tx.periods) ? (
                        <span className="block text-xs font-medium text-violet-600">
                          {tx.periodsPerMonth && tx.periodsPerMonth > 1
                            ? `${tx.periods} ${t(`vg.unit${tx.periodsPerMonth}`)}`
                            : `${tx.months} ${t("col.monthsShort")}`}
                          {tx.interestRate != null
                            ? ` @ ${tx.interestRate}% ${t("col.perMonth")}`
                            : ""}
                        </span>
                      ) : null}
                      {tx.eMoney ? (
                        <span className="block text-xs font-medium text-sky-600">
                          {t("pay.inclEmoney", { amount: formatINR(tx.eMoney) })}
                        </span>
                      ) : null}
                      {tx.note && (
                        <span className="block truncate text-xs text-gray-400">{tx.note}</span>
                      )}
                    </span>
                    {/* TOPUP is money out to the customer; payments are money received. */}
                    <span
                      className={`text-sm font-bold ${
                        isTopup ? "text-amber-600" : "text-emerald-600"
                      }`}
                    >
                      {isTopup ? "−" : "+"}
                      {formatINR(tx.amount)}
                    </span>
                    <TxnEditButton
                      label={chipLabel}
                      tx={{
                        id: tx.id,
                        type: tx.type,
                        amount: tx.amount,
                        eMoney: tx.eMoney ?? 0,
                        date: tx.date,
                        note: tx.note,
                        months: tx.months ?? null,
                        periods: tx.periods ?? null,
                        periodsPerMonth: tx.periodsPerMonth ?? null,
                        interestRate: tx.interestRate ?? null,
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {settleOpen && (
        <SettleModal
          collateralId={detail.id}
          identifier={detail.identifier}
          customerName={detail.customerName}
          onClose={() => setSettleOpen(false)}
        />
      )}

      {advanceOpen && (
        <AdvanceModal
          collateralId={detail.id}
          identifier={detail.identifier}
          customerName={detail.customerName}
          currentPrincipal={detail.amountLended}
          onClose={() => setAdvanceOpen(false)}
        />
      )}
    </div>
  );
}

function SmallStat({
  label,
  value,
  Icon,
  tone,
  sub,
}: {
  label: string;
  value: string;
  Icon: React.ComponentType<{ width?: number; height?: number; className?: string }>;
  tone: string;
  sub?: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-gray-400">
        <Icon width={15} height={15} />
        <span className="text-[11px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <div className={`mt-2 text-xl font-bold ${tone}`}>{value}</div>
      {sub && <div className="mt-1 text-[11px] font-medium text-gray-400">{sub}</div>}
    </div>
  );
}
