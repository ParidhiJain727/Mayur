"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, formatNumber } from "@/lib/format";
import { jewelleryLabel } from "@/lib/jewellery";
import { DateText } from "@/components/DateText";
import StatusBadge from "@/components/StatusBadge";
import UdhariSettleModal from "@/components/customers/UdhariSettleModal";
import UdhariRepayModal from "@/components/udhari/UdhariRepayModal";
import {
  ArrowLeft,
  MoneyInIcon,
  LockIcon,
  WalletIcon,
  TagIcon,
  CoinsIcon,
  OnlinePayIcon,
  CheckCircle,
  PhoneIcon,
} from "@/components/Icons";

interface Repayment {
  id: string;
  hardCash: number;
  eMoney: number;
  amount: number;
  date: string | Date;
  note: string | null;
}

interface Detail {
  id: string;
  identifier: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  metal: "GOLD" | "SILVER";
  type: string | null;
  boxNumber: number | null;
  quantity: number | null;
  weight: number | null;
  hardCash: number;
  eMoney: number;
  udhari: number;
  saleValue: number;
  repaid: number;
  outstanding: number;
  totalReceived: number;
  date: string | Date;
  createdBy: string | null;
  settled: boolean;
  settledAt: string | Date | null;
  settledBy: string | null;
  signatureData: string | null;
  repayments: Repayment[];
}

export default function UdhariSaleView({ detail }: { detail: Detail }) {
  const { t, lang } = useI18n();
  const [settleOpen, setSettleOpen] = useState(false);
  const [repayOpen, setRepayOpen] = useState(false);

  const productLabel =
    detail.metal === "GOLD"
      ? `${jewelleryLabel(detail.type ?? "", lang)} × ${formatNumber(
          detail.quantity ?? 0
        )}`
      : `${t("stock.box")} ${detail.boxNumber} · ${formatWeight(detail.weight ?? 0)}`;

  return (
    <div className="space-y-6">
      <Link
        href={`/udhari/${detail.customerId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft width={16} height={16} />
        {detail.customerName}
      </Link>

      {/* Header */}
      <div className="card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-rose-600 text-2xl font-bold uppercase text-white">
              {detail.identifier}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold">{formatINR(detail.saleValue)}</h1>
                <StatusBadge status={detail.settled ? "SETTLED" : "ACTIVE"} />
              </div>
              <p className="mt-1 text-sm text-gray-500">
                <Link
                  href={`/udhari/${detail.customerId}`}
                  className="font-medium text-gray-700 hover:underline"
                >
                  {detail.customerName}
                </Link>{" "}
                · {t("udhari.rentId")} {detail.identifier.toUpperCase()} ·{" "}
                <DateText value={detail.date} />
              </p>
              {detail.customerPhone && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-gray-500">
                  <PhoneIcon width={14} height={14} /> {detail.customerPhone}
                </p>
              )}
            </div>
          </div>
          {!detail.settled && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => setRepayOpen(true)}>
                <MoneyInIcon width={16} height={16} />
                {t("udhari.repayButton")}
              </button>
              <button className="btn-danger" onClick={() => setSettleOpen(true)}>
                <LockIcon width={16} height={16} />
                {t("udhari.settleButton")}
              </button>
            </div>
          )}
        </div>

        {detail.settled && (
          <div className="mt-5 flex flex-col gap-4 rounded-xl bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle width={22} height={22} className="text-emerald-600" />
              <div className="text-sm">
                <div className="font-semibold text-emerald-800">
                  {t("udhari.settleSuccess")}
                </div>
                <div className="text-emerald-700">
                  {t("col.settledOn")} <DateText value={detail.settledAt} />
                  {detail.settledBy
                    ? ` · ${t("col.settledBy")} ${detail.settledBy}`
                    : ""}
                </div>
              </div>
            </div>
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
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SmallStat
          label={t("udhari.saleValue")}
          value={formatINR(detail.saleValue)}
          Icon={TagIcon}
          tone="text-gray-900"
        />
        <SmallStat
          label={t("udhari.received")}
          value={formatINR(detail.totalReceived)}
          Icon={MoneyInIcon}
          tone="text-emerald-600"
        />
        <SmallStat
          label={t("udhari.field")}
          value={formatINR(detail.udhari)}
          Icon={WalletIcon}
          tone="text-violet-600"
          sub={
            detail.repaid > 0
              ? `${formatINR(detail.repaid)} ${t("udhari.repaidSoFar")}`
              : undefined
          }
        />
        <SmallStat
          label={t("udhari.pending")}
          value={formatINR(detail.outstanding)}
          Icon={CoinsIcon}
          tone="text-rose-600"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* What was sold */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-base font-bold">{t("udhari.itemSold")}</h2>
          <div className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2.5">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                detail.metal === "GOLD" ? "bg-amber-400" : "bg-slate-400"
              }`}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{productLabel}</span>
              <span className="text-xs text-gray-400">
                {t(detail.metal === "GOLD" ? "metal.gold" : "metal.silver")}
              </span>
            </span>
          </div>

          <dl className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
            <Row
              label={t("pay.hardCash")}
              value={formatINR(detail.hardCash)}
              tone="text-emerald-600"
              Icon={CoinsIcon}
            />
            <Row
              label={t("pay.emoney")}
              value={formatINR(detail.eMoney)}
              tone="text-sky-600"
              Icon={OnlinePayIcon}
            />
            <Row
              label={t("udhari.field")}
              value={formatINR(detail.udhari)}
              tone="text-rose-600"
              Icon={WalletIcon}
            />
          </dl>
        </div>

        {/* Repayment log */}
        <div className="card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">{t("udhari.repayLog")}</h2>
            <span className="text-xs text-gray-400">
              {t("col.totalPaid")}: {formatINR(detail.repaid)}
            </span>
          </div>
          {detail.repayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">
              {t("udhari.noRepayments")}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {detail.repayments.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <span className="chip bg-emerald-50 text-emerald-700">
                    {t("udhari.repayment")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-gray-700">
                      <DateText value={r.date} />
                    </span>
                    {r.eMoney > 0 && (
                      <span className="block text-xs font-medium text-sky-600">
                        {t("pay.inclEmoney", { amount: formatINR(r.eMoney) })}
                      </span>
                    )}
                    {r.note && (
                      <span className="block truncate text-xs text-gray-400">
                        {r.note}
                      </span>
                    )}
                  </span>
                  <span className="text-sm font-bold text-emerald-600">
                    +{formatINR(r.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {settleOpen && (
        <UdhariSettleModal
          udhariSaleId={detail.id}
          identifier={detail.identifier}
          customerName={detail.customerName}
          pending={detail.outstanding}
          onClose={() => setSettleOpen(false)}
        />
      )}

      {repayOpen && (
        <UdhariRepayModal
          customerId={detail.customerId}
          identifier={detail.identifier}
          customerName={detail.customerName}
          outstanding={detail.outstanding}
          onClose={() => setRepayOpen(false)}
        />
      )}
    </div>
  );
}

function Row({
  label,
  value,
  tone,
  Icon,
}: {
  label: string;
  value: string;
  tone: string;
  Icon: React.ComponentType<{ width?: number; height?: number; className?: string }>;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt className="inline-flex items-center gap-1.5 text-gray-500">
        <Icon width={14} height={14} className="text-gray-400" />
        {label}
      </dt>
      <dd className={`font-semibold ${tone}`}>{value}</dd>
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
