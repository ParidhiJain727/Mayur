"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight } from "@/lib/format";
import { DateText } from "@/components/DateText";
import { UsersIcon, ChevronRight, PackageIcon } from "@/components/Icons";

interface DealerRow {
  id: string;
  name: string;
  entryCount: number;
  inAmount: number;
  inFineGold: number;
  lastDate: string | Date | null;
}

export default function DiaryView({ dealers }: { dealers: DealerRow[] }) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-900 text-white">
          <UsersIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("vyapari.diaryTitle")}</h1>
          <p className="text-sm text-gray-500">{t("vyapari.diarySubtitle")}</p>
        </div>
      </div>

      {dealers.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-300">
            <PackageIcon width={26} height={26} />
          </div>
          <p className="font-semibold text-gray-500">{t("vyapari.noDealers")}</p>
          <Link href="/vyapari" className="btn-primary">
            <PackageIcon width={16} height={16} />
            {t("vyapari.purchaseNav")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {dealers.map((d) => (
            <Link
              key={d.id}
              href={`/vyapari/diary/${d.id}`}
              className="card group flex items-center gap-4 p-4 transition hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-bold text-white">
                {d.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{d.name}</div>
                <div className="mt-0.5 text-xs text-gray-500">
                  {t("vyapari.entryCount", { count: d.entryCount })}
                  {d.lastDate && (
                    <>
                      {" · "}
                      <DateText value={d.lastDate} />
                    </>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-semibold">
                  {d.inAmount > 0 && (
                    <span className="text-emerald-600">{formatINR(d.inAmount)}</span>
                  )}
                  {d.inFineGold > 0 && (
                    <span className="text-amber-600">{formatWeight(d.inFineGold)}</span>
                  )}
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
  );
}
