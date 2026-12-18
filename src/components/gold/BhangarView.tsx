"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight } from "@/lib/format";
import { categoryLabel, getGoldCategory } from "@/lib/inventory";
import type { BhangarDay, OldGoldLineRow, OldGoldPurchaseRow } from "@/server/inventoryQueries";
import { deleteOldGoldPurchase } from "@/server/inventoryActions";
import { DateText } from "@/components/DateText";
import { CalendarIcon, CoinsIcon, TrashIcon } from "@/components/Icons";
import { ProofThumbs } from "./OldGold";
import { useRowHover } from "./HuidTooltip";
import { errorText } from "./shared";

/**
 * Bhangar (old gold) tally: day-by-day grams, fine grams and amount bought,
 * with running totals and a total row, then every purchase with its proofs.
 */
export default function BhangarView({
  purchases,
  days,
}: {
  purchases: OldGoldPurchaseRow[];
  days: BhangarDay[];
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const total = {
    purchases: days.reduce((n, d) => n + d.purchases, 0),
    pieces: days.reduce((n, d) => n + d.pieces, 0),
    weight: r3(days.reduce((n, d) => n + d.weight, 0)),
    fine: r3(days.reduce((n, d) => n + d.fine, 0)),
    amount: days.reduce((n, d) => n + d.amount, 0),
  };

  const ornamentName = (l: OldGoldLineRow) => {
    if (l.ornament === "other") return l.ornamentOther || t("og.other");
    const c = getGoldCategory(l.ornament);
    return c ? categoryLabel(c, lang) : l.ornament;
  };

  // Hover a day: "Sr 4 · Haar: HUID · 10 g · seller" for each ornament bought.
  const hover = useRowHover();
  const byId = new Map(purchases.map((p) => [p.id, p]));
  const dayLines = (d: BhangarDay) =>
    d.purchaseIds.flatMap((pid) => {
      const p = byId.get(pid);
      if (!p) return [];
      return p.lines.map((l) => ({
        label: `${t("og.srNo")} ${p.srNo ?? "—"} · ${ornamentName(l)}`,
        huid: l.huid ?? "",
        note: [formatWeight(l.weight), p.sellerName].filter(Boolean).join(" · "),
      }));
    });

  async function remove(id: string) {
    if (!window.confirm(t("og.confirmDelete"))) return;
    setBusyId(id);
    setError(null);
    const res = await deleteOldGoldPurchase(id);
    setBusyId(null);
    if (res.ok) router.refresh();
    else setError(errorText(t, res.error));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white">
            <CalendarIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t("og.navBhangar")}</h1>
            <p className="text-sm text-gray-500">
              {total.purchases === 0
                ? t("og.tallySubtitle")
                : t("og.tallySummary", {
                    weight: formatWeight(total.weight),
                    fine: formatWeight(total.fine),
                    amount: formatINR(total.amount),
                  })}
            </p>
          </div>
        </div>
        <Link href="/gold/old-gold" className="btn-primary">
          <CoinsIcon width={16} height={16} />
          {t("og.newPurchase")}
        </Link>
      </div>

      {days.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-2 py-16 text-center">
          <p className="font-semibold text-gray-500">{t("og.empty")}</p>
          <p className="text-sm text-gray-400">{t("og.emptyHint")}</p>
        </div>
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="whitespace-nowrap bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-left">{t("og.date")}</th>
                    <th className="px-4 py-3 text-right">{t("og.purchases")}</th>
                    <th className="px-4 py-3 text-right">{t("og.pieces")}</th>
                    <th className="px-4 py-3 text-right text-emerald-600">{t("og.weight")}</th>
                    <th className="px-4 py-3 text-right text-amber-700">{t("og.fine")}</th>
                    <th className="px-4 py-3 text-right">{t("og.amount")}</th>
                    <th className="border-l border-[var(--border)] px-4 py-3 text-right">{t("og.closeWeight")}</th>
                    <th className="px-4 py-3 text-right text-amber-700">{t("og.closeFine")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {days.map((d) => (
                    <tr key={d.day} className="cursor-help hover:bg-amber-50/40" {...hover.bind(dayLines(d))}>
                      <td className="whitespace-nowrap px-4 py-3">
                        <DateText value={`${d.day}T12:00:00`} />
                      </td>
                      <td className="px-4 py-3 text-right">{d.purchases}</td>
                      <td className="px-4 py-3 text-right">{d.pieces}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatWeight(d.weight)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-amber-700">{formatWeight(d.fine)}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatINR(d.amount)}</td>
                      <td className="border-l border-[var(--border)] px-4 py-3 text-right font-bold">
                        {formatWeight(d.closeWeight)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-amber-700">{formatWeight(d.closeFine)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-gray-300 bg-amber-50/60 font-bold">
                  <tr>
                    <td className="px-4 py-3">{t("tally.total")}</td>
                    <td className="px-4 py-3 text-right">{total.purchases}</td>
                    <td className="px-4 py-3 text-right">{total.pieces}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">{formatWeight(total.weight)}</td>
                    <td className="px-4 py-3 text-right text-amber-800">{formatWeight(total.fine)}</td>
                    <td className="px-4 py-3 text-right">{formatINR(total.amount)}</td>
                    <td className="border-l border-[var(--border)] px-4 py-3 text-right">{formatWeight(total.weight)}</td>
                    <td className="px-4 py-3 text-right text-amber-800">{formatWeight(total.fine)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {hover.tip}
          </div>
          <p className="-mt-3 text-xs text-gray-400">{t("og.hoverHint")}</p>

          <section>
            <h2 className="mb-3 text-lg font-bold">{t("og.register")}</h2>
            {error && (
              <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">{error}</div>
            )}
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-4 py-3">{t("og.srNo")}</th>
                      <th className="px-4 py-3">{t("og.date")}</th>
                      <th className="px-4 py-3">{t("og.sellerName")}</th>
                      <th className="px-4 py-3">{t("og.ornaments")}</th>
                      <th className="px-4 py-3 text-right">{t("og.weight")}</th>
                      <th className="px-4 py-3 text-right">{t("og.fine")}</th>
                      <th className="px-4 py-3 text-right">{t("og.amount")}</th>
                      <th className="px-4 py-3">{t("og.proofs")}</th>
                      <th className="w-10 px-2 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {purchases.map((p) => (
                      <tr key={p.id} className="align-top">
                        <td className="px-4 py-3 font-semibold">{p.srNo ?? "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <DateText value={p.date} />
                        </td>
                        <td className="px-4 py-3 font-medium">{p.sellerName || "—"}</td>
                        <td className="px-4 py-3">
                          <ul className="space-y-0.5">
                            {p.lines.map((l, i) => (
                              <li key={i} className="text-xs">
                                <span className="font-semibold text-gray-800">{ornamentName(l)}</span>
                                {l.huid && " "}
                                {l.huid && (
                                  <span className="font-mono text-[11px] font-semibold tracking-wide text-gray-700">
                                    {l.huid}
                                  </span>
                                )}
                                <span className="text-gray-500">
                                  {" · "}
                                  {formatWeight(l.weight)}
                                  {l.purity !== null && ` · ${l.purity}%`}
                                  {l.fineWeight !== null && ` · ${t("og.fineShort")} ${formatWeight(l.fineWeight)}`}
                                  {l.amount !== null && ` · ${formatINR(l.amount)}`}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatWeight(p.weight)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-amber-700">
                          {formatWeight(p.fine)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatINR(p.amount)}</td>
                        <td className="px-4 py-3">{p.proofId ? <ProofThumbs proofId={p.proofId} /> : "—"}</td>
                        <td className="px-2 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => remove(p.id)}
                            disabled={busyId === p.id}
                            className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                            title={t("inv.delete")}
                            aria-label={t("inv.delete")}
                          >
                            <TrashIcon width={15} height={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
