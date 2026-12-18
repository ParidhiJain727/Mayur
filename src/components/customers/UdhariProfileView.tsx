"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, formatNumber } from "@/lib/format";
import { jewelleryLabel } from "@/lib/jewellery";
import { DateText } from "@/components/DateText";
import StatCard from "@/components/StatCard";
import {
  WalletIcon,
  CoinsIcon,
  MoneyInIcon,
  PhoneIcon,
  PinIcon,
  ArrowLeft,
  TagIcon,
  LockIcon,
  CheckCircle,
  ChevronRight,
} from "@/components/Icons";

interface UdhariSaleRow {
  id: string;
  identifier: string;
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
  date: string | Date;
  settled: boolean;
  settledAt: string | Date | null;
  settledBy: string | null;
  repayments: {
    id: string;
    hardCash: number;
    eMoney: number;
    amount: number;
    date: string | Date;
    note: string | null;
  }[];
}

interface UdhariProfile {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  createdAt: string | Date;
  totalSaleValue: number;
  totalReceived: number;
  totalPending: number;
  saleCount: number;
  sales: UdhariSaleRow[];
}

export default function UdhariProfileView({
  profile,
}: {
  profile: UdhariProfile;
}) {
  const { t, lang } = useI18n();

  function productLabel(s: UdhariSaleRow): string {
    return s.metal === "GOLD"
      ? `${jewelleryLabel(s.type ?? "", lang)} × ${formatNumber(s.quantity ?? 0)}`
      : `${t("stock.box")} ${s.boxNumber} · ${formatWeight(s.weight ?? 0)}`;
  }

  return (
    <div className="space-y-6">
      <Link
        href="/customers"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft width={16} height={16} />
        {t("cust.title")}
      </Link>

      {/* Header card */}
      <div className="card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-rose-600 text-xl font-bold text-white">
              {profile.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h1 className="text-2xl font-bold">{profile.name}</h1>
              <p className="text-sm font-medium text-rose-500">
                {t("udhari.profileSubtitle")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                {profile.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <PhoneIcon width={14} height={14} /> {profile.phone}
                  </span>
                )}
                {profile.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <PinIcon width={14} height={14} /> {profile.address}
                  </span>
                )}
                <span>
                  {t("profile.memberSince")} <DateText value={profile.createdAt} />
                </span>
              </div>
            </div>
          </div>
          <Link href="/stock/sales" className="btn-primary">
            <TagIcon width={16} height={16} />
            {t("udhari.button")}
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title={t("udhari.totalValue")}
          value={formatINR(profile.totalSaleValue, { compact: true })}
          sub={formatINR(profile.totalSaleValue)}
          accent="blue"
          Icon={TagIcon}
        />
        <StatCard
          title={t("udhari.received")}
          value={formatINR(profile.totalReceived, { compact: true })}
          sub={formatINR(profile.totalReceived)}
          accent="green"
          Icon={MoneyInIcon}
        />
        <StatCard
          title={t("udhari.pending")}
          value={formatINR(profile.totalPending, { compact: true })}
          sub={formatINR(profile.totalPending)}
          accent="red"
          Icon={CoinsIcon}
        />
        <StatCard
          title={t("udhari.sales")}
          value={String(profile.saleCount)}
          accent="purple"
          Icon={WalletIcon}
        />
      </div>

      {/* Sales list */}
      <div>
        <h2 className="mb-3 text-lg font-bold">{t("udhari.sales")}</h2>
        {profile.sales.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 py-12 text-center">
            <WalletIcon width={26} height={26} className="text-gray-300" />
            <p className="text-sm text-gray-400">{t("udhari.noSales")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {profile.sales.map((s) => {
              const open = !s.settled && s.outstanding > 0;
              return (
                <Link
                  key={s.id}
                  href={`/udhari/sale/${s.id}`}
                  className="card group block p-5 transition hover:shadow-md hover:ring-1 hover:ring-rose-200"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-rose-400 to-rose-600 text-base font-bold uppercase text-white">
                        {s.identifier}
                      </span>
                      <div>
                        <div className="text-base font-bold">{productLabel(s)}</div>
                        <div className="text-xs text-gray-400">
                          {t("udhari.rentId")} {s.identifier.toUpperCase()} ·{" "}
                          <DateText value={s.date} />
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold">{formatINR(s.saleValue)}</div>
                      <div className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                        {t("udhari.saleValue")}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <MiniStat
                      label={t("pay.hardCash")}
                      value={formatINR(s.hardCash, { compact: true })}
                      tone="emerald"
                    />
                    <MiniStat
                      label={t("pay.emoney")}
                      value={formatINR(s.eMoney, { compact: true })}
                      tone="sky"
                    />
                    <MiniStat
                      label={t("udhari.pending")}
                      value={formatINR(s.outstanding, { compact: true })}
                      tone="rose"
                    />
                  </div>

                  {/* Repayment log — each a "+" money-in against this udhari */}
                  {s.repayments.length > 0 && (
                    <ul className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-3">
                      {s.repayments.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="text-gray-500">
                            {t("udhari.repayment")} · <DateText value={r.date} />
                            {r.eMoney > 0 && (
                              <span className="ml-1 text-sky-500">
                                ({t("pay.inclEmoney", {
                                  amount: formatINR(r.eMoney),
                                })})
                              </span>
                            )}
                          </span>
                          <span className="font-bold text-emerald-600">
                            +{formatINR(r.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                    {s.settled ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                        <CheckCircle width={14} height={14} />
                        {t("udhari.settled")}
                        {s.settledAt && (
                          <span className="font-normal text-gray-400">
                            · <DateText value={s.settledAt} />
                          </span>
                        )}
                      </span>
                    ) : open ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600">
                        <LockIcon width={14} height={14} />
                        {t("udhari.openSale")}
                      </span>
                    ) : (
                      <span className="font-medium text-gray-400">
                        {t("udhari.fullyPaid")}
                      </span>
                    )}
                    <ChevronRight
                      width={16}
                      height={16}
                      className="text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-rose-400"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "emerald" | "sky" | "rose";
}) {
  const toneCls =
    tone === "emerald"
      ? "text-emerald-600"
      : tone === "sky"
        ? "text-sky-600"
        : "text-rose-600";
  return (
    <div className="rounded-lg bg-gray-50 py-2">
      <div className={`text-sm font-bold ${toneCls}`}>{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-400">
        {label}
      </div>
    </div>
  );
}
