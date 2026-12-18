"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { DateText } from "@/components/DateText";
import StatCard from "@/components/StatCard";
import UshinaModal from "@/components/UshinaModal";
import { HandshakeIcon, PlusIcon, WalletIcon, ChevronRight } from "@/components/Icons";

interface UshinaRow {
  id: string;
  name: string;
  amount: number;
  date: string | Date;
  direction: "OUT" | "IN";
  eMoney?: number;
  note?: string | null;
}

export default function UshinaView({
  data,
}: {
  data: {
    totalOut: number;
    totalIn: number;
    outstanding: number;
    ushinas: UshinaRow[];
  };
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {open && <UshinaModal onClose={() => setOpen(false)} />}

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-400 to-indigo-600 text-white shadow-sm">
            <HandshakeIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t("ushina.pageTitle")}</h1>
            <p className="text-sm text-gray-500">{t("ushina.subtitle")}</p>
          </div>
        </div>
        <button
          type="button"
          className="btn-primary shrink-0 self-start sm:self-auto"
          onClick={() => setOpen(true)}
        >
          <PlusIcon width={16} height={16} />
          {t("ushina.button")}
        </button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t("ushina.totalOut")}
          value={formatINR(data.totalOut, { compact: true })}
          sub={formatINR(data.totalOut)}
          accent="red"
          Icon={WalletIcon}
        />
        <StatCard
          title={t("ushina.totalIn")}
          value={formatINR(data.totalIn, { compact: true })}
          sub={formatINR(data.totalIn)}
          accent="green"
          Icon={WalletIcon}
        />
        <StatCard
          title={t("ushina.outstanding")}
          value={formatINR(data.outstanding, { compact: true })}
          sub={formatINR(data.outstanding)}
          accent="blue"
          Icon={HandshakeIcon}
        />
      </div>

      {/* List */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <HandshakeIcon width={18} height={18} className="text-gray-400" />
            {t("ushina.list")}
          </h2>
          <span className="text-xs font-semibold text-gray-400">
            {data.ushinas.length}
          </span>
        </div>

        {data.ushinas.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
              <ChevronRight width={22} height={22} />
            </div>
            <p className="text-sm text-gray-400">{t("ushina.empty")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {data.ushinas.map((u) => {
              const isIn = u.direction === "IN";
              return (
                <li key={u.id} className="flex items-start gap-3 py-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase ${
                      isIn ? "bg-emerald-50 text-emerald-600" : "bg-indigo-50 text-indigo-600"
                    }`}
                  >
                    U
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {u.name}
                    </span>
                    <span className="text-xs text-gray-400">
                      {t(isIn ? "ushina.received" : "ushina.given")} ·{" "}
                      <DateText value={u.date} />
                    </span>
                    {u.eMoney ? (
                      <span className="mt-0.5 block text-xs font-medium text-sky-600">
                        {t("pay.inclEmoney", { amount: formatINR(u.eMoney) })}
                      </span>
                    ) : null}
                    {u.note && (
                      <span className="mt-0.5 block truncate text-xs text-gray-500">
                        {u.note}
                      </span>
                    )}
                  </span>
                  <span
                    className={`shrink-0 self-start text-sm font-bold ${
                      isIn ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {isIn ? "+" : "−"}
                    {formatINR(u.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
