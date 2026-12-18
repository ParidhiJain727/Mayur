"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import type { MortgageSummary as Summary } from "@/server/queries";
import MortgageSummary from "./MortgageSummary";
import VyapariBadge from "@/components/VyapariBadge";
import KindToggle, { type Kind } from "@/components/KindToggle";

/** Which period the mortgage summary covers (from the `m` / `d` URL params). */
export interface SummaryFilter {
  mode: "all" | "month" | "day";
  value: string; // yyyy-mm (month) or yyyy-mm-dd (day)
}
import {
  SearchIcon,
  UsersIcon,
  PlusIcon,
  ChevronRight,
  WalletIcon,
  LockIcon,
} from "@/components/Icons";

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  isVyapari: boolean;
  collateralCount: number;
  activeCount: number;
  totalLent: number;
}

interface UdhariRow {
  id: string;
  name: string;
  phone: string | null;
  pending: number;
  udhariCount: number;
  awaitingRelease: number;
}

export default function CustomersView({
  customers,
  udhariCustomers,
  summary,
  summaryFilter,
  kind,
  initialQuery,
  initialUdhariQuery,
}: {
  customers: CustomerRow[];
  udhariCustomers: UdhariRow[];
  summary: Summary;
  summaryFilter: SummaryFilter;
  kind: Kind;
  initialQuery: string;
  initialUdhariQuery: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  // Each column searches independently: `q` → mortgage, `uq` → udhari.
  const [query, setQuery] = useState(initialQuery);
  const [udhariQuery, setUdhariQuery] = useState(initialUdhariQuery);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const handle = setTimeout(() => {
      // Keep the summary's month / day while the searches change.
      const params = new URLSearchParams(window.location.search);
      params.delete("q");
      params.delete("uq");
      if (query.trim()) params.set("q", query.trim());
      if (udhariQuery.trim()) params.set("uq", udhariQuery.trim());
      const qs = params.toString();
      router.replace(`/customers${qs ? `?${qs}` : ""}`);
    }, 250);
    return () => clearTimeout(handle);
  }, [query, udhariQuery, router]);

  // Left column: mortgage customers (those holding at least one collateral).
  const mortgageCustomers = customers.filter((c) => c.collateralCount > 0);
  const totalPending = udhariCustomers.reduce((s, c) => s + c.pending, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-900 text-white">
            <UsersIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t("cust.title")}</h1>
            <p className="text-sm text-gray-500">{t("cust.subtitle")}</p>
          </div>
        </div>
        <Link href="/money-out" className="btn-primary self-start sm:self-auto">
          <PlusIcon width={16} height={16} />
          {t("cust.addNew")}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: mortgage customers */}
        <div className="lg:col-span-2">
          <div className="relative mb-4">
            <SearchIcon
              width={18}
              height={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              className="field !py-3 pl-11 text-base"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("cust.searchMortgagePlaceholder")}
              autoFocus
            />
          </div>

          <MortgageSummary s={summary} filter={summaryFilter} kind={kind} />

          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <UsersIcon width={18} height={18} className="text-gray-400" />
              {t("cust.mortgageHeading")}
            </h2>
            <div className="flex items-center gap-3">
              <KindToggle
                kind={kind}
                onChange={(k) => {
                  const params = new URLSearchParams(window.location.search);
                  params.delete("k");
                  if (k !== "all") params.set("k", k);
                  const qs = params.toString();
                  router.replace(`/customers${qs ? `?${qs}` : ""}`, { scroll: false });
                }}
              />
              <span className="text-xs font-semibold text-gray-400">{mortgageCustomers.length}</span>
            </div>
          </div>

          {mortgageCustomers.length === 0 ? (
            <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-50 text-gray-300">
                <UsersIcon width={26} height={26} />
              </div>
              <p className="font-semibold text-gray-500">{t("cust.noResults")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {mortgageCustomers.map((c) => (
                <Link
                  key={c.id}
                  href={`/customers/${c.id}`}
                  className="card group flex items-center gap-4 p-4 transition hover:shadow-md"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-sm font-bold text-white">
                    {c.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{c.name}</span>
                      {c.isVyapari && <VyapariBadge />}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500">
                      <span>
                        {t("cust.collateralCount", { count: c.collateralCount })}
                      </span>
                      {c.activeCount > 0 && (
                        <span className="chip bg-amber-50 px-2 py-0.5 text-amber-700">
                          {t("dash.activeCount", { count: c.activeCount })}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-gray-700">
                      {formatINR(c.totalLent)}
                    </div>
                  </div>
                  <ChevronRight
                    width={18}
                    height={18}
                    className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
                  />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right: udhari customers + pending */}
        <div className="lg:col-span-1">
          <div className="relative mb-4">
            <SearchIcon
              width={18}
              height={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              className="field !py-3 pl-11 text-base"
              value={udhariQuery}
              onChange={(e) => setUdhariQuery(e.target.value)}
              placeholder={t("cust.searchUdhariPlaceholder")}
            />
          </div>

          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <WalletIcon width={18} height={18} className="text-rose-400" />
              {t("cust.udhariHeading")}
            </h2>
            {totalPending > 0 && (
              <span className="chip bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-600">
                {formatINR(totalPending)}
              </span>
            )}
          </div>

          {udhariCustomers.length === 0 ? (
            <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-200">
                <WalletIcon width={26} height={26} />
              </div>
              <p className="font-semibold text-gray-500">{t("cust.noUdhari")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {udhariCustomers.map((c) => (
                <Link
                  key={c.id}
                  href={`/udhari/${c.id}`}
                  className="card group flex items-center gap-3 p-4 transition hover:shadow-md"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-rose-600 text-sm font-bold text-white">
                    {c.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{c.name}</div>
                    <div className="mt-0.5 text-xs text-gray-500">
                      {t("udhari.saleCount", { count: c.udhariCount })}
                    </div>
                    {c.pending > 0 ? (
                      <div className="mt-1 text-xs font-bold text-rose-600">
                        {t("udhari.pending")}: {formatINR(c.pending)}
                      </div>
                    ) : null}
                    {/* Paid off but not yet signed for — the release is still owed. */}
                    {c.awaitingRelease > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <LockIcon width={12} height={12} />
                        {t("udhari.awaitingRelease", { count: c.awaitingRelease })}
                      </div>
                    )}
                  </div>
                  <ChevronRight
                    width={18}
                    height={18}
                    className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
                  />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
