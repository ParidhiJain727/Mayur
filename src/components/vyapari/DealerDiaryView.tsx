"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight } from "@/lib/format";
import { DateText } from "@/components/DateText";
import {
  ArrowLeft,
  MoneyInIcon,
  MoneyOutIcon,
  CoinsIcon,
  ScaleIcon,
} from "@/components/Icons";

interface DiaryEntry {
  id: string;
  amount: number | null;
  fineGold: number | null;
  note: string | null;
  date: string | Date;
}

interface Dealer {
  id: string;
  name: string;
  note: string | null;
  createdAt: string | Date;
  inEntries: DiaryEntry[];
  outEntries: DiaryEntry[];
  inAmount: number;
  inFineGold: number;
  outAmount: number;
  outFineGold: number;
}

export default function DealerDiaryView({ dealer }: { dealer: Dealer }) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Link
        href="/vyapari/diary"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft width={16} height={16} />
        {t("vyapari.diaryTitle")}
      </Link>

      {/* Header */}
      <div className="card p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-xl font-bold text-white">
            {dealer.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h1 className="text-2xl font-bold">{dealer.name}</h1>
            <p className="text-sm font-medium text-emerald-600">
              {t("vyapari.dealerSubtitle")}
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {t("profile.memberSince")} <DateText value={dealer.createdAt} />
            </p>
          </div>
        </div>
      </div>

      {/* In / Out columns */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DiaryColumn
          title={t("vyapari.inColumn")}
          Icon={MoneyInIcon}
          tone="in"
          entries={dealer.inEntries}
          totalAmount={dealer.inAmount}
          totalFineGold={dealer.inFineGold}
          emptyText={t("vyapari.noIn")}
        />
        <DiaryColumn
          title={t("vyapari.outColumn")}
          Icon={MoneyOutIcon}
          tone="out"
          entries={dealer.outEntries}
          totalAmount={dealer.outAmount}
          totalFineGold={dealer.outFineGold}
          emptyText={t("vyapari.noOut")}
        />
      </div>
    </div>
  );
}

function DiaryColumn({
  title,
  Icon,
  tone,
  entries,
  totalAmount,
  totalFineGold,
  emptyText,
}: {
  title: string;
  Icon: React.ComponentType<{ width?: number; height?: number; className?: string }>;
  tone: "in" | "out";
  entries: DiaryEntry[];
  totalAmount: number;
  totalFineGold: number;
  emptyText: string;
}) {
  const { t } = useI18n();
  const isIn = tone === "in";
  const accent = isIn ? "text-emerald-600" : "text-rose-600";
  const sign = isIn ? "+" : "−";

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className={`flex items-center gap-2 text-base font-bold ${accent}`}>
          <Icon width={18} height={18} />
          {title}
        </h2>
        <span className="text-xs font-semibold text-gray-400">{entries.length}</span>
      </div>

      {/* Subtotals — ₹ and fine gold kept separate (different units). */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-gray-50 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            <CoinsIcon width={13} height={13} />
            {t("vyapari.amount")}
          </div>
          <div className={`mt-1 text-lg font-bold ${accent}`}>
            {formatINR(totalAmount)}
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            <ScaleIcon width={13} height={13} />
            {t("vyapari.fineGold")}
          </div>
          <div className={`mt-1 text-lg font-bold ${accent}`}>
            {formatWeight(totalFineGold)}
          </div>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-400">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {entries.map((e) => {
            const isGold = e.fineGold != null;
            return (
              <li key={e.id} className="flex items-start gap-3 py-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isGold
                      ? "bg-amber-50 text-amber-600"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {isGold ? (
                    <ScaleIcon width={16} height={16} />
                  ) : (
                    <CoinsIcon width={16} height={16} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-gray-400">
                    <DateText value={e.date} />
                  </span>
                  {e.note && (
                    <span className="mt-0.5 block truncate text-xs text-gray-500">
                      {e.note}
                    </span>
                  )}
                </span>
                <span className={`shrink-0 self-center text-sm font-bold ${accent}`}>
                  {sign}
                  {isGold ? formatWeight(e.fineGold ?? 0) : formatINR(e.amount ?? 0)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
