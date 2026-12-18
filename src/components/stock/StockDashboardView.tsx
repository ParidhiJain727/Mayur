"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { jewelleryLabel } from "@/lib/jewellery";
import { formatNumber, formatWeight } from "@/lib/format";
import StatCard from "@/components/StatCard";
import type { StockSnapshot } from "@/server/stockQueries";
import {
  GemIcon,
  CoinsIcon,
  ScaleIcon,
  BoxesIcon,
  PackageIcon,
} from "@/components/Icons";

export default function StockDashboardView({
  snapshot,
}: {
  snapshot: StockSnapshot;
}) {
  const { t, lang } = useI18n();
  const { gold, silverBoxes } = snapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white shadow-sm">
            <GemIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t("stock.dashTitle")}</h1>
            <p className="text-sm text-gray-500">{t("stock.dashSubtitle")}</p>
          </div>
        </div>
        <Link href="/stock/up" className="btn-primary shrink-0 self-start sm:self-auto">
          <PackageIcon width={16} height={16} />
          {t("stock.upTitle")}
        </Link>
      </div>

      {/* Live totals */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title={t("stock.stat.goldPieces")}
          value={formatNumber(snapshot.goldTotalPieces)}
          accent="amber"
          Icon={CoinsIcon}
        />
        <StatCard
          title={t("stock.stat.goldTypes")}
          value={formatNumber(snapshot.goldTypeCount)}
          accent="purple"
          Icon={GemIcon}
        />
        <StatCard
          title={t("stock.stat.silverWeight")}
          value={formatWeight(snapshot.silverTotalWeight)}
          accent="teal"
          Icon={ScaleIcon}
        />
        <StatCard
          title={t("stock.stat.boxesUsed")}
          value={`${formatNumber(snapshot.silverBoxesUsed)} / 100`}
          accent="blue"
          Icon={BoxesIcon}
        />
      </div>

      {/* Gold stock by type */}
      <section className="card p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <h2 className="text-base font-bold">{t("stock.goldHeading")}</h2>
          <span className="text-xs text-gray-400">· {t("stock.goldSubheading")}</span>
        </div>

        {gold.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">{t("stock.noGold")}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {gold.map((g) => (
              <div
                key={g.type}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-amber-50/40 px-3.5 py-3"
              >
                <span className="truncate text-sm font-medium text-gray-700">
                  {jewelleryLabel(g.type, lang)}
                </span>
                <span className="shrink-0 text-right">
                  <span className="text-lg font-bold text-gray-900">
                    {formatNumber(g.quantity)}
                  </span>
                  <span className="ml-1 text-[11px] font-medium text-gray-400">
                    {t("stock.pieces")}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Silver stock by box */}
      <section className="card p-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
          <h2 className="text-base font-bold">{t("stock.silverHeading")}</h2>
          <span className="text-xs text-gray-400">· {t("stock.silverSubheading")}</span>
        </div>

        {silverBoxes.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-400">{t("stock.noSilver")}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {silverBoxes.map((s) => (
              <div
                key={s.boxNumber}
                className="rounded-xl border border-[var(--border)] bg-slate-50 px-3.5 py-3"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  <BoxesIcon width={13} height={13} />
                  {t("stock.box")} {s.boxNumber}
                </div>
                <div className="mt-1 text-lg font-bold text-gray-900">
                  {formatWeight(s.weight)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
