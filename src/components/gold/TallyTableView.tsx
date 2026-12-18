"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatWeight } from "@/lib/format";
import { categoryLabel, type InventoryCategory } from "@/lib/inventory";
import type { CategoryTally } from "@/server/inventoryQueries";
import { DateText } from "@/components/DateText";
import { ArrowLeft, ChevronRight } from "@/components/Icons";
import type { TallyRow } from "@/lib/tally";
import { useRowHover } from "./HuidTooltip";

/** Day-by-day stock tally of one ornament, in ascending date order. */
export default function TallyTableView({
  category,
  tally,
}: {
  category: InventoryCategory;
  tally: CategoryTally;
}) {
  const { t, lang } = useI18n();
  const rows = tally.rows; // oldest date first
  const totalPlus = Math.round(rows.reduce((n, r) => n + r.plus, 0) * 1000) / 1000;
  const totalMinus = Math.round(rows.reduce((n, r) => n + r.minus, 0) * 1000) / 1000;
  const net = Math.round((totalPlus - totalMinus) * 1000) / 1000;
  const hasOpening = tally.opening.weight !== 0 || tally.opening.qty !== 0;
  const hover = useRowHover();

  /** Hover lines for a day: "+ Sr 3: HUID1, HUID2 · 2 pcs · 10 g" (− for sales). */
  const moveLines = (r: TallyRow) =>
    r.moves.map((m) => ({
      label: `${m.dir === "in" ? "+" : "−"} ${t("inv.srNo")} ${m.srNo ?? "—"}`,
      huid: m.huids.join(", "),
      note: `${t("tally.pcs", { count: m.pieces })} · ${formatWeight(m.weight)}`,
    }));

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <Link
          href="/gold/tally"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft width={15} height={15} />
          {t("tally.title")}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">
              {t("tally.title")}
            </p>
            <h1 className="text-2xl font-bold">{categoryLabel(category, lang)}</h1>
            <div className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-gray-500">
              <span>
                {t("tally.current")}:{" "}
                <span className="font-semibold text-amber-600">
                  {formatWeight(tally.closing.weight)}
                </span>
                {" · "}
                <span className="font-semibold text-gray-900">
                  {t("tally.pcs", { count: tally.closing.qty })}
                </span>
                {" · "}
                {t("tally.fine")}:{" "}
                <span className="font-semibold text-gray-900">{formatWeight(tally.closing.fine)}</span>
              </span>
            </div>
          </div>
          <Link href={`/gold/${category.key}`} className="btn-ghost">
            {t("tally.viewItems")}
            <ChevronRight width={16} height={16} />
          </Link>
        </div>
      </div>

      {hasOpening && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t("tally.openingNote", {
            weight: formatWeight(tally.opening.weight),
            count: tally.opening.qty,
          })}
        </div>
      )}

      {tally.noPurityWeight > 0 && (
        <div className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">
          {t("tally.noPurityNote", { weight: formatWeight(tally.noPurityWeight) })}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-2 py-16 text-center">
          <p className="font-semibold text-gray-500">{t("tally.empty")}</p>
          <p className="text-sm text-gray-400">{t("tally.emptyHint")}</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left">{t("tally.date")}</th>
                  <th className="px-4 py-3 text-right text-emerald-600">{t("tally.plus")}</th>
                  <th className="px-4 py-3 text-right text-red-600">{t("tally.minus")}</th>
                  <th className="border-l border-[var(--border)] px-4 py-3 text-right">
                    {t("tally.openWeight")}
                  </th>
                  <th className="px-4 py-3 text-right">{t("tally.closeWeight")}</th>
                  <th className="border-l border-[var(--border)] px-4 py-3 text-right">
                    {t("tally.openQty")}
                  </th>
                  <th className="px-4 py-3 text-right">{t("tally.closeQty")}</th>
                  <th className="border-l border-[var(--border)] px-4 py-3 text-right text-amber-700">
                    {t("tally.closeFine")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((r) => (
                  <tr key={r.day} className="cursor-help hover:bg-amber-50/40" {...hover.bind(moveLines(r))}>
                    <td className="whitespace-nowrap px-4 py-3">
                      <DateText value={`${r.day}T12:00:00`} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">
                      {formatWeight(r.plus)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">
                      {formatWeight(r.minus)}
                    </td>
                    <td className="border-l border-[var(--border)] px-4 py-3 text-right text-gray-600">
                      {formatWeight(r.openWeight)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{formatWeight(r.closeWeight)}</td>
                    <td className="border-l border-[var(--border)] px-4 py-3 text-right text-gray-600">
                      {r.openQty}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">{r.closeQty}</td>
                    <td className="border-l border-[var(--border)] px-4 py-3 text-right font-bold text-amber-700">
                      {formatWeight(r.closeFine)}
                    </td>
                  </tr>
                ))}
              </tbody>
              {/* Net of every day: total in / out, and stock from the first day's start to the last day's end. */}
              <tfoot className="border-t-2 border-gray-300 bg-amber-50/60 font-bold">
                <tr>
                  <td className="px-4 py-3">
                    <div>{t("tally.total")}</div>
                    <div className="text-xs font-semibold text-gray-500">
                      {t("tally.net")}: {net >= 0 ? "+" : "−"}
                      {formatWeight(Math.abs(net))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-700">{formatWeight(totalPlus)}</td>
                  <td className="px-4 py-3 text-right text-red-700">{formatWeight(totalMinus)}</td>
                  <td className="border-l border-[var(--border)] px-4 py-3 text-right text-gray-600">
                    {formatWeight(rows[0].openWeight)}
                  </td>
                  <td className="px-4 py-3 text-right">{formatWeight(tally.closing.weight)}</td>
                  <td className="border-l border-[var(--border)] px-4 py-3 text-right text-gray-600">
                    {rows[0].openQty}
                  </td>
                  <td className="px-4 py-3 text-right">{tally.closing.qty}</td>
                  <td className="border-l border-[var(--border)] px-4 py-3 text-right text-amber-800">
                    {formatWeight(tally.closing.fine)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {hover.tip}
        </div>
      )}
      {rows.length > 0 && <p className="text-xs text-gray-400">{t("tally.hoverHint")}</p>}
    </div>
  );
}
