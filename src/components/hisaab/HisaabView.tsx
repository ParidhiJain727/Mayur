"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight } from "@/lib/format";
import { formatMonths } from "@/lib/interestPeriods";
import { jewelleryLabel } from "@/lib/jewellery";
import { DateText } from "@/components/DateText";
import { ArrowLeft } from "@/components/Icons";
import type { Hisaab } from "@/server/hisaabQueries";

/**
 * A customer's account statement, read-only: no buttons that change anything.
 * Built to be turned toward the customer across the counter.
 */
export default function HisaabView({ hisaab }: { hisaab: Hisaab }) {
  const { t, lang } = useI18n();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800"
      >
        <ArrowLeft width={16} height={16} />
        {t("hisaab.back")}
      </Link>

      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            {t("hisaab.title")}
          </p>
          <h1 className="text-2xl font-bold">{hisaab.name}</h1>
          {hisaab.phone && <p className="mt-0.5 text-sm text-gray-500">{hisaab.phone}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-400">{t("hisaab.totalOutstanding")}</p>
          <p className="text-2xl font-bold text-amber-600">{formatINR(hisaab.totalOutstanding)}</p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold">{t("hisaab.loans")}</h2>
        {hisaab.loans.length === 0 && (
          <p className="text-sm text-gray-400">{t("hisaab.noLoans")}</p>
        )}
        {hisaab.loans.map((l) => (
          <div key={l.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-lg font-bold uppercase text-white">
                  {l.identifier}
                </span>
                <div>
                  <p className="text-lg font-bold">
                    {formatINR(l.amountLended)}{" "}
                    <span
                      className={`chip ${
                        l.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {l.status === "ACTIVE" ? "Active" : "Settled"}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {t("hisaab.lentOn")} <DateText value={l.borrowingDate} />
                    {l.interestRate != null && (
                      <>
                        {" · "}
                        {t("hisaab.rate")} {l.interestRate}% {t("hisaab.perMonth")}
                      </>
                    )}
                    {l.status === "SETTLED" && l.settledAt && (
                      <>
                        {" · "}
                        {t("hisaab.settledOn")} <DateText value={l.settledAt} />
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400">{t("hisaab.outstanding")}</p>
                <p className="text-xl font-bold text-amber-600">{formatINR(l.outstanding)}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Stat label={t("hisaab.interestPaid")} value={formatINR(l.interestPaid)} />
              <Stat label={t("hisaab.principalPaid")} value={formatINR(l.principalPaid)} />
              <Stat label={t("col.interestMonthsPaid")} value={formatMonths(l.interestMonthsPaid)} />
            </div>

            {l.items.length > 0 && (
              <p className="mt-4 text-sm text-gray-600">
                <span className="font-semibold">{t("hisaab.items")}: </span>
                {l.items
                  .map(
                    (it) =>
                      `${jewelleryLabel(it.type, lang)}${it.quantity > 1 ? ` ×${it.quantity}` : ""}${
                        it.weight ? ` (${formatWeight(it.weight)})` : ""
                      }`
                  )
                  .join(", ")}
              </p>
            )}

            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <p className="mb-2 text-sm font-semibold">{t("hisaab.log")}</p>
              {l.payments.length === 0 ? (
                <p className="text-sm text-gray-400">{t("hisaab.noLog")}</p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {l.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                      <span>
                        <span className="font-semibold">
                          {p.type === "INTEREST"
                            ? t("txn.interest")
                            : p.type === "MUDDAL"
                              ? t("txn.muddal")
                              : t("col.extraAdvanced")}
                        </span>{" "}
                        <span className="text-gray-400">
                          · <DateText value={p.date} />
                        </span>
                      </span>
                      <span
                        className={`font-bold ${p.type === "TOPUP" ? "text-rose-600" : "text-emerald-600"}`}
                      >
                        {p.type === "TOPUP" ? "−" : "+"}
                        {formatINR(p.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">{t("hisaab.udhari")}</h2>
        {hisaab.udhari.length === 0 && (
          <p className="text-sm text-gray-400">{t("hisaab.noUdhari")}</p>
        )}
        {hisaab.udhari.map((u) => (
          <div key={u.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="font-semibold">
                <span className="uppercase">{u.identifier}</span>
                {" · "}
                {u.metal === "GOLD" && u.type
                  ? `${jewelleryLabel(u.type, lang)}${u.quantity && u.quantity > 1 ? ` ×${u.quantity}` : ""}`
                  : u.weight
                    ? `${t("col.silver")} ${formatWeight(u.weight)}`
                    : t("col.silver")}
              </p>
              <p className="text-xs text-gray-500">
                <DateText value={u.date} />
                {" · "}
                {t("hisaab.owed")} {formatINR(u.owed)}
                {" · "}
                {t("hisaab.repaid")} {formatINR(u.repaid)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">{t("hisaab.pending")}</p>
              <p className="text-lg font-bold text-amber-600">{formatINR(u.pending)}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-3 py-2">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}
