"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, formatNumber } from "@/lib/format";
import { jewelleryLabel } from "@/lib/jewellery";
import { DateText } from "@/components/DateText";
import BackupButton from "@/components/BackupButton";
import AutoRefresh from "@/components/dashboard/AutoRefresh";
import UshinaReminder from "@/components/dashboard/UshinaReminder";
import CollectionAlerts, {
  type CollectionAlertItem,
} from "@/components/dashboard/CollectionAlerts";
import MiscTransactionModal from "@/components/dashboard/MiscTransactionModal";
import UdhariReminder, {
  type UdhariReminderItem,
} from "@/components/dashboard/UdhariReminder";
import {
  MoneyInIcon,
  MoneyOutIcon,
  ChevronRight,
  OnlinePayIcon,
  PlusIcon,
} from "@/components/Icons";

interface MoneyIn {
  id: string;
  collateralId: string | null;
  identifier: string | null;
  customerId: string | null;
  customerName: string;
  type: "INTEREST" | "MUDDAL" | "USHINA" | "SALE" | "UDHARI" | "MISC";
  amount: number;
  eMoney?: number;
  date: string | Date;
  note?: string | null;
  // Present only on SALE / UDHARI rows:
  metal?: "GOLD" | "SILVER";
  saleType?: string | null;
  boxNumber?: number | null;
  quantity?: number | null;
  weight?: number | null;
}

interface MoneyOut {
  id: string;
  collateralId: string | null;
  identifier: string | null;
  customerId: string | null;
  customerName: string;
  type: "LOAN" | "TOPUP" | "USHINA" | "EMONEY" | "UDHARI" | "MISC" | "VYAPARI";
  amount: number;
  date: string | Date;
  note?: string | null;
  // Present only on a VYAPARI dealer-payment row:
  dealerId?: string | null;
  // Present only on an e-money SALE mirror or a UDHARI row:
  isSale?: boolean;
  metal?: "GOLD" | "SILVER";
  saleType?: string | null;
  boxNumber?: number | null;
  quantity?: number | null;
  weight?: number | null;
}

interface DashData {
  activeLoans: number;
  settledLoans: number;
  customers: number;
  udhariReminders: UdhariReminderItem[];
  collectionAlerts: CollectionAlertItem[];
  udhariPending: number;
  totalLent: number;
  interestCollected: number;
  goldHeld: number;
  silverHeld: number;
  moneyIns: MoneyIn[];
  moneyOuts: MoneyOut[];
  ushinaOut: number;
  ushinaIn: number;
  ushinaOutstanding: number;
}

export default function DashboardView({
  data,
  userName,
  lastAutoBackupAt,
}: {
  data: DashData;
  userName: string;
  lastAutoBackupAt?: string | Date | null;
}) {
  const { t, lang } = useI18n();
  // Which miscellaneous-transaction modal is open, if any.
  const [miscDir, setMiscDir] = useState<"IN" | "OUT" | null>(null);

  // Lists are chronological (newest at the bottom); keep the latest in view.
  const moneyInRef = useRef<HTMLUListElement>(null);
  const moneyOutRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = moneyInRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data.moneyIns]);
  useEffect(() => {
    const el = moneyOutRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data.moneyOuts]);

  const hour = new Date().getHours();
  const greetKey =
    hour < 12 ? "dash.morning" : hour < 17 ? "dash.afternoon" : "dash.evening";

  const dateStr = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-6">
      <AutoRefresh />
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            {t(greetKey)}
            {userName ? `, ${userName}` : ""} <span className="align-middle">👋</span>
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {dateStr} · {t("dash.overview")}
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <CollectionAlerts alerts={data.collectionAlerts} />
            <UdhariReminder reminders={data.udhariReminders} />
            <UshinaReminder
              outstanding={data.ushinaOutstanding}
              given={data.ushinaOut}
              received={data.ushinaIn}
            />
            <BackupButton />
          </div>
          <p className="text-xs text-gray-400">
            {lastAutoBackupAt ? (
              <>
                {t("dash.autoBackupLast")}:{" "}
                <DateText value={new Date(lastAutoBackupAt)} />{" "}
                {new Date(lastAutoBackupAt).toLocaleTimeString(
                  lang === "hi" ? "hi-IN" : "en-IN",
                  { hour: "2-digit", minute: "2-digit" }
                )}
              </>
            ) : (
              t("dash.autoBackupPending")
            )}
          </p>
        </div>
      </div>

      {/* Money in / money out */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Money in */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <MoneyInIcon width={18} height={18} className="text-gray-400" />
              {t("dash.moneyIns")}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-400">
                {data.moneyIns.length}
              </span>
              <button
                type="button"
                onClick={() => setMiscDir("IN")}
                aria-label={t("misc.addIn")}
                title={t("misc.addIn")}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100"
              >
                <PlusIcon width={16} height={16} />
              </button>
            </div>
          </div>
          {data.moneyIns.length === 0 ? (
            <EmptyRow text={t("dash.noMoneyIns")} />
          ) : (
            <ul
              ref={moneyInRef}
              className="max-h-[28rem] divide-y divide-[var(--border)] overflow-y-auto"
            >
              {data.moneyIns.map((p) => {
                const typeKey =
                  p.type === "INTEREST"
                    ? "txn.interest"
                    : p.type === "MUDDAL"
                      ? "txn.muddal"
                      : p.type === "SALE"
                        ? "txn.sale"
                        : p.type === "UDHARI"
                          ? "txn.udhari"
                          : p.type === "MISC"
                            ? "misc.label"
                            : "txn.ushina";
                const badge =
                  p.type === "USHINA"
                    ? "bg-indigo-50 text-indigo-600"
                    : p.type === "SALE"
                      ? "bg-amber-50 text-amber-600"
                      : p.type === "UDHARI"
                        ? "bg-rose-50 text-rose-600"
                        : p.type === "MISC"
                          ? "bg-gray-100 text-gray-500"
                          : p.type === "INTEREST"
                            ? "bg-violet-50 text-violet-600"
                            : "bg-emerald-50 text-emerald-600";
                // For a sale, build a localised product description as the title;
                // a misc entry uses its note (or a generic label) as its title.
                const saleTitle =
                  p.type === "SALE"
                    ? buildSaleLabel(p, t, lang)
                    : p.type === "MISC"
                      ? p.note || t("misc.label")
                      : p.customerName;
                const inner = (
                  <>
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase ${badge}`}
                    >
                      {p.type === "USHINA" ? (
                        "U"
                      ) : p.type === "SALE" ? (
                        "S"
                      ) : p.type === "MISC" ? (
                        "M"
                      ) : (
                        p.identifier
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {saleTitle}
                      </span>
                      <span className="text-xs text-gray-400">
                        {t(typeKey)} · <DateText value={p.date} />
                      </span>
                      {p.type === "UDHARI" && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          {buildSaleLabel(p, t, lang)}
                        </span>
                      )}
                      {p.eMoney ? (
                        <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-sky-600">
                          <OnlinePayIcon width={12} height={12} />
                          {t("pay.inclEmoney", { amount: formatINR(p.eMoney) })}
                        </span>
                      ) : null}
                      {p.note && p.type !== "MISC" && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          {p.note}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 self-start text-sm font-bold text-emerald-600">
                      +{formatINR(p.amount)}
                    </span>
                  </>
                );
                const href = p.collateralId
                  ? `/collateral/${p.collateralId}`
                  : p.type === "UDHARI" && p.customerId
                    ? `/udhari/${p.customerId}`
                    : p.type === "SALE"
                      ? "/stock"
                      : "/ushina";
                return (
                  <li key={p.id}>
                    {/* Misc entries belong to no profile — render as a plain row. */}
                    {p.type === "MISC" ? (
                      <div className="flex items-start gap-3 py-3">{inner}</div>
                    ) : (
                      <Link
                        href={href}
                        className="flex items-start gap-3 py-3 hover:opacity-80"
                      >
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Money out */}
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <MoneyOutIcon width={18} height={18} className="text-gray-400" />
              {t("dash.moneyOuts")}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-400">
                {data.moneyOuts.length}
              </span>
              <button
                type="button"
                onClick={() => setMiscDir("OUT")}
                aria-label={t("misc.addOut")}
                title={t("misc.addOut")}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition hover:bg-rose-100"
              >
                <PlusIcon width={16} height={16} />
              </button>
            </div>
          </div>
          {data.moneyOuts.length === 0 ? (
            <EmptyRow text={t("dash.noMoneyOuts")} />
          ) : (
            <ul
              ref={moneyOutRef}
              className="max-h-[28rem] divide-y divide-[var(--border)] overflow-y-auto"
            >
              {data.moneyOuts.map((o) => {
                const typeKey =
                  o.type === "LOAN"
                    ? "txn.loan"
                    : o.type === "TOPUP"
                      ? "txn.topup"
                      : o.type === "EMONEY"
                        ? "pay.emoney"
                        : o.type === "UDHARI"
                          ? "txn.udhari"
                          : o.type === "MISC"
                            ? "misc.label"
                            : o.type === "VYAPARI"
                              ? "vyapari.paymentLabel"
                              : "txn.ushina";
                const isEmoney = o.type === "EMONEY";
                const badge = isEmoney
                  ? "bg-sky-50 text-sky-600"
                  : o.type === "USHINA"
                    ? "bg-indigo-50 text-indigo-600"
                    : o.type === "UDHARI"
                      ? "bg-rose-50 text-rose-600"
                      : o.type === "MISC"
                        ? "bg-gray-100 text-gray-500"
                        : o.type === "VYAPARI"
                          ? "bg-teal-50 text-teal-600"
                          : o.type === "LOAN"
                            ? "bg-gray-900 text-white"
                            : "bg-amber-50 text-amber-600";
                const inner = (
                  <>
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase ${badge}`}
                    >
                      {isEmoney ? (
                        <OnlinePayIcon width={16} height={16} />
                      ) : o.type === "USHINA" ? (
                        "U"
                      ) : o.type === "MISC" ? (
                        "M"
                      ) : o.type === "VYAPARI" ? (
                        "V"
                      ) : (
                        o.identifier
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {o.isSale
                          ? buildSaleLabel(o, t, lang)
                          : o.type === "MISC"
                            ? o.note || t("misc.label")
                            : o.customerName}
                      </span>
                      <span className="text-xs text-gray-400">
                        {isEmoney ? (
                          <DateText value={o.date} />
                        ) : (
                          <>
                            {t(typeKey)} · <DateText value={o.date} />
                          </>
                        )}
                      </span>
                      {o.type === "UDHARI" && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          {buildSaleLabel(o, t, lang)}
                        </span>
                      )}
                      {isEmoney && (
                        <span className="mt-0.5 block text-xs font-bold text-sky-600">
                          {t("pay.emoney")}
                        </span>
                      )}
                      {o.note && o.type !== "MISC" && (
                        <span className="mt-0.5 block truncate text-xs text-gray-500">
                          {o.note}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 self-start text-sm font-bold text-rose-600">
                      −{formatINR(o.amount)}
                    </span>
                  </>
                );
                const outHref = o.collateralId
                  ? `/collateral/${o.collateralId}`
                  : o.customerId
                    ? `/udhari/${o.customerId}`
                    : o.type === "VYAPARI" && o.dealerId
                      ? `/vyapari/diary/${o.dealerId}`
                      : o.isSale
                        ? "/stock"
                        : "/ushina";
                return (
                  <li key={o.id}>
                    {/* Misc entries belong to no profile — render as a plain row. */}
                    {o.type === "MISC" ? (
                      <div className="flex items-start gap-3 py-3">{inner}</div>
                    ) : (
                      <Link
                        href={outHref}
                        className="flex items-start gap-3 py-3 hover:opacity-80"
                      >
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {miscDir && (
        <MiscTransactionModal
          direction={miscDir}
          onClose={() => setMiscDir(null)}
        />
      )}
    </div>
  );
}

/** Localised "Necklace × 3" / "Box 7 · 250 g" label for a jewellery sale row. */
function buildSaleLabel(
  s: {
    metal?: "GOLD" | "SILVER";
    saleType?: string | null;
    boxNumber?: number | null;
    quantity?: number | null;
    weight?: number | null;
  },
  t: (k: string, v?: Record<string, string | number>) => string,
  lang: "en" | "hi"
): string {
  return s.metal === "GOLD"
    ? `${jewelleryLabel(s.saleType ?? "", lang)} × ${formatNumber(s.quantity ?? 0)}`
    : `${t("stock.box")} ${s.boxNumber} · ${formatWeight(s.weight ?? 0)}`;
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
        <ChevronRight width={22} height={22} />
      </div>
      <p className="text-sm text-gray-400">{text}</p>
    </div>
  );
}
