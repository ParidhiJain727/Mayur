"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import type { ComponentType, SVGProps } from "react";
import { formatDateIN, formatWeight, todayInputValue } from "@/lib/format";
import type { MortgageSummary as Summary } from "@/server/queries";
import type { SummaryFilter } from "./CustomersView";
import {
  WalletIcon,
  CoinsIcon,
  PercentIcon,
  ScaleIcon,
  LockIcon,
  HourglassIcon,
  BellIcon,
  MoneyOutIcon,
} from "@/components/Icons";

/** Whole rupees, Indian grouping: ₹8,25,500 */
const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

const ACCENTS = {
  blue: ["from-blue-400 to-blue-600", "bg-blue-50 text-blue-600"],
  amber: ["from-amber-400 to-amber-500", "bg-amber-50 text-amber-600"],
  purple: ["from-violet-400 to-violet-600", "bg-violet-50 text-violet-600"],
  green: ["from-emerald-400 to-emerald-600", "bg-emerald-50 text-emerald-600"],
  teal: ["from-teal-400 to-teal-600", "bg-teal-50 text-teal-600"],
  red: ["from-rose-400 to-rose-600", "bg-rose-50 text-rose-600"],
  pink: ["from-pink-400 to-pink-600", "bg-pink-50 text-pink-600"],
} as const;

/** Compact stat tile: the value never truncates in a 4-across grid. */
function StatCard({
  title,
  value,
  sub,
  accent,
  Icon,
}: {
  title: string;
  value: string;
  sub?: string;
  accent: keyof typeof ACCENTS;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}) {
  const [bar, icon] = ACCENTS[accent];
  return (
    <div className="card relative overflow-hidden p-4">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${bar}`} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-gray-400">{title}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${icon}`}>
          <Icon width={16} height={16} />
        </span>
      </div>
      <p className="mt-1 break-words text-xl font-bold leading-tight text-gray-900">{value}</p>
      {sub && <p className="mt-1 text-xs leading-snug text-gray-500">{sub}</p>}
    </div>
  );
}

/** Whole-book mortgage figures shown above the customer list, for all time, a month or a day. */
export default function MortgageSummary({
  s,
  filter,
  kind = "all",
}: {
  s: Summary;
  filter: SummaryFilter;
  kind?: "all" | "customers" | "vyaparis";
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const period = filter.mode !== "all";

  /** Switch the period, keeping the customer searches in the URL. */
  function go(mode: SummaryFilter["mode"], value: string) {
    const params = new URLSearchParams(window.location.search);
    params.delete("m");
    params.delete("d");
    if (mode === "month" && value) params.set("m", value);
    if (mode === "day" && value) params.set("d", value);
    const qs = params.toString();
    router.replace(`/customers${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const periodLabel =
    filter.mode === "month"
      ? new Date(`${filter.value}-01T12:00:00`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
          month: "long",
          year: "numeric",
        })
      : filter.mode === "day"
        ? formatDateIN(`${filter.value}T12:00:00`)
        : "";

  const tab = (mode: SummaryFilter["mode"], label: string, value: string) => (
    <button
      type="button"
      onClick={() => go(mode, value)}
      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
        filter.mode === mode ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <section className="mb-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{t("cust.summaryTitle")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[var(--border)] bg-white p-0.5">
            {tab("all", t("cust.fAll"), "")}
            {tab("month", t("cust.fMonth"), filter.mode === "month" ? filter.value : todayInputValue().slice(0, 7))}
            {tab("day", t("cust.fDay"), filter.mode === "day" ? filter.value : todayInputValue())}
          </div>
          {filter.mode === "month" && (
            <input
              type="month"
              aria-label={t("cust.fMonth")}
              className="field !w-auto !rounded-lg !px-2 !py-1 text-sm"
              value={filter.value}
              onChange={(e) => e.target.value && go("month", e.target.value)}
            />
          )}
          {filter.mode === "day" && (
            <input
              type="date"
              aria-label={t("cust.fDay")}
              className="field !w-auto !rounded-lg !px-2 !py-1 text-sm"
              value={filter.value}
              onChange={(e) => e.target.value && go("day", e.target.value)}
            />
          )}
        </div>
      </div>
      <p className="mb-3 text-xs text-gray-500">
        {period
          ? t("cust.fNote", { period: periodLabel, date: formatDateIN(s.asOf) })
          : t("cust.summaryAll")}
        {kind !== "all" && (
          <span className="ml-2 chip bg-indigo-50 text-indigo-700">
            {t(kind === "vyaparis" ? "cust.kVyaparis" : "cust.kCustomers")}
          </span>
        )}
      </p>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          title={t("cust.sActive")}
          value={String(s.activeLoans)}
          sub={
            period
              ? t("cust.sActiveSubPeriod", { customers: s.activeCustomers, new: s.newLoans, settled: s.settledLoans })
              : t("cust.sActiveSub", { customers: s.activeCustomers, settled: s.settledLoans })
          }
          accent="blue"
          Icon={LockIcon}
        />
        <StatCard
          title={t("cust.sOutstanding")}
          value={inr(s.outstanding)}
          sub={t("cust.sOutstandingSub")}
          accent="amber"
          Icon={WalletIcon}
        />
        <StatCard
          title={period ? t("cust.sLentPeriod") : t("cust.sLent")}
          value={inr(s.totalLent)}
          sub={
            period
              ? t("cust.sLentPeriodSub", { count: s.newLoans, extra: inr(s.extraAdvances) })
              : t("cust.sLentSub")
          }
          accent="purple"
          Icon={MoneyOutIcon}
        />
        <StatCard
          title={t("cust.sInterest")}
          value={inr(s.interestReceived)}
          sub={t("cust.sInterestSub", { amount: inr(s.principalRepaid) })}
          accent="green"
          Icon={PercentIcon}
        />
        <StatCard
          title={t("cust.sGold")}
          value={formatWeight(s.goldHeld)}
          sub={t("cust.sFine", { weight: formatWeight(s.fineGold) })}
          accent="amber"
          Icon={CoinsIcon}
        />
        <StatCard
          title={t("cust.sSilver")}
          value={formatWeight(s.silverHeld)}
          sub={t("cust.sFine", { weight: formatWeight(s.fineSilver) })}
          accent="teal"
          Icon={ScaleIcon}
        />
        <StatCard
          title={t("cust.sOverdue")}
          value={String(s.overdueLoans)}
          sub={t("cust.sOverdueSub")}
          accent="red"
          Icon={BellIcon}
        />
        <StatCard
          title={t("cust.sDue")}
          value={inr(s.interestDue)}
          sub={
            s.loansWithoutRate > 0
              ? t("cust.sDueNoRate", { count: s.loansWithoutRate })
              : t("cust.sDueSub")
          }
          accent="pink"
          Icon={HourglassIcon}
        />
      </div>
    </section>
  );
}
