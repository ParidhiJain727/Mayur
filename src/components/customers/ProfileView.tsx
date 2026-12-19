"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight } from "@/lib/format";
import { DateText } from "@/components/DateText";
import StatCard from "@/components/StatCard";
import StatusBadge from "@/components/StatusBadge";
import VaultBadge from "@/components/VaultBadge";
import CustomerEdit from "@/components/edit/CustomerEdit";
import {
  WalletIcon,
  CoinsIcon,
  PercentIcon,
  GemIcon,
  PlusIcon,
  MoneyInIcon,
  PhoneIcon,
  PinIcon,
  ChevronRight,
  ArrowLeft,
} from "@/components/Icons";

interface Collateral {
  id: string;
  identifier: string;
  withFinancier?: string | null; // financier's name while re-pledged
  amountLended: number;
  interestRate: number | null;
  note: string | null;
  goldWeight: number;
  silverWeight: number;
  borrowingDate: string | Date;
  status: "ACTIVE" | "SETTLED";
  interestPaid: number;
  principalPaid: number;
  outstanding: number;
  itemCount: number;
  txnCount: number;
}

interface Profile {
  id: string;
  name: string;
  isVyapari?: boolean;
  phone: string | null;
  address: string | null;
  birthDate: string | Date | null;
  anniversaryDate: string | Date | null;
  createdAt: string | Date;
  totalLent: number;
  outstanding: number;
  interestCollected: number;
  activeCount: number;
  collaterals: Collateral[];
}

export default function ProfileView({ profile }: { profile: Profile }) {
  const { t } = useI18n();
  const moneyInHref = `/money-in${profile.isVyapari ? "/vyapari" : ""}?customerId=${profile.id}&name=${encodeURIComponent(
    profile.name
  )}`;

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
      <div className="card relative p-6 sm:pr-14">
        <CustomerEdit customer={profile} />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 text-xl font-bold text-white">
              {profile.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h1 className="text-2xl font-bold">{profile.name}</h1>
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
                {profile.birthDate && (
                  <span>
                    {t("mo.birthDate")}: <DateText value={profile.birthDate} />
                  </span>
                )}
                {profile.anniversaryDate && (
                  <span>
                    {t("mo.anniversaryDate")}: <DateText value={profile.anniversaryDate} />
                  </span>
                )}
                <span>
                  {t("profile.memberSince")} <DateText value={profile.createdAt} />
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/money-out" className="btn-dark">
              <PlusIcon width={16} height={16} />
              {t("profile.addCollateral")}
            </Link>
            <Link href={moneyInHref} className="btn-primary">
              <MoneyInIcon width={16} height={16} />
              {t("profile.recordPayment")}
            </Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title={t("profile.totalLent")}
          value={formatINR(profile.totalLent, { compact: true })}
          sub={formatINR(profile.totalLent)}
          accent="green"
          Icon={WalletIcon}
        />
        <StatCard
          title={t("profile.outstanding")}
          value={formatINR(profile.outstanding, { compact: true })}
          sub={formatINR(profile.outstanding)}
          accent="amber"
          Icon={CoinsIcon}
        />
        <StatCard
          title={t("profile.interestCollected")}
          value={formatINR(profile.interestCollected, { compact: true })}
          sub={formatINR(profile.interestCollected)}
          accent="purple"
          Icon={PercentIcon}
        />
        <StatCard
          title={t("profile.activeCollaterals")}
          value={String(profile.activeCount)}
          accent="blue"
          Icon={GemIcon}
        />
      </div>

      {/* Collaterals */}
      <div>
        <h2 className="mb-3 text-lg font-bold">{t("profile.collaterals")}</h2>
        {profile.collaterals.length === 0 ? (
          <div className="card flex flex-col items-center gap-2 py-12 text-center">
            <GemIcon width={26} height={26} className="text-gray-300" />
            <p className="text-sm text-gray-400">{t("profile.noCollaterals")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {profile.collaterals.map((c) => (
              <Link
                key={c.id}
                href={`/collateral/${c.id}`}
                className="card group p-5 transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-900 text-base font-bold uppercase text-white">
                      {c.identifier}
                    </span>
                    <div className="min-w-0">
                      <div className="text-lg font-bold">{formatINR(c.amountLended)}</div>
                      <div className="text-xs text-gray-400">
                        {t("col.lentOn")} <DateText value={c.borrowingDate} />
                        {c.interestRate !== null && (
                          <span className="ml-1.5 inline-flex items-center rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600">
                            {t("col.interestRate")} {c.interestRate}% {t("col.perMonth")}
                          </span>
                        )}
                      </div>
                      {c.note && (
                        <div
                          className="mt-1 truncate text-xs italic text-gray-500"
                          title={c.note}
                        >
                          {c.note}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={c.status} />
                    {c.status === "ACTIVE" && <VaultBadge withFinancier={!!c.withFinancier} />}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <MiniStat
                    label={t("col.interestPaid")}
                    value={formatINR(c.interestPaid, { compact: true })}
                    tone="violet"
                  />
                  <MiniStat
                    label={t("col.principalPaid")}
                    value={formatINR(c.principalPaid, { compact: true })}
                    tone="emerald"
                  />
                  <MiniStat
                    label={t("col.outstanding")}
                    value={formatINR(c.outstanding, { compact: true })}
                    tone="amber"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-gray-500">
                  <span className="flex gap-3">
                    {c.goldWeight > 0 && (
                      <span>
                        <span className="text-amber-500">●</span> {formatWeight(c.goldWeight)}
                      </span>
                    )}
                    {c.silverWeight > 0 && (
                      <span>
                        <span className="text-slate-400">●</span> {formatWeight(c.silverWeight)}
                      </span>
                    )}
                    <span>· {c.txnCount} logs</span>
                  </span>
                  <ChevronRight
                    width={16}
                    height={16}
                    className="text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
                  />
                </div>
              </Link>
            ))}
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
  tone: "violet" | "emerald" | "amber";
}) {
  const toneCls =
    tone === "violet"
      ? "text-violet-600"
      : tone === "emerald"
        ? "text-emerald-600"
        : "text-amber-600";
  return (
    <div className="rounded-lg bg-gray-50 py-2">
      <div className={`text-sm font-bold ${toneCls}`}>{value}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-400">
        {label}
      </div>
    </div>
  );
}
