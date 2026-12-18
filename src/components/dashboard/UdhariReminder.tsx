"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { BellIcon, WalletIcon, CheckIcon, ChevronRight } from "@/components/Icons";

export interface UdhariReminderItem {
  saleId: string;
  customerId: string;
  customerName: string;
  identifier: string;
  outstanding: number;
  date: string | Date;
}

const DISMISS_KEY = "udhari_reminders_dismissed";
const DAY = 24 * 60 * 60 * 1000;
const INTERVAL_DAYS = 5; // re-nudge every 5 days from when the udhari was taken

type Dismissed = Record<string, number>;

function loadDismissed(): Dismissed {
  try {
    return JSON.parse(localStorage.getItem(DISMISS_KEY) || "{}") as Dismissed;
  } catch {
    return {};
  }
}

/**
 * Notification beside the Backup button for pending udhari. For each ongoing
 * udhari (a, b, c…) it re-nudges every 5 days counted from the date that udhari
 * was taken. "Remind me in 5 days" snoozes the currently-due items to their next
 * 5-day checkpoint. Renders nothing when no udhari is pending.
 */
export default function UdhariReminder({
  reminders,
}: {
  reminders: UdhariReminderItem[];
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dueIds, setDueIds] = useState<Set<string>>(new Set());

  // Compute each item's current 5-day checkpoint and whether it's newly due.
  const withMeta = reminders.map((r) => {
    const days = Math.max(0, Math.floor((Date.now() - new Date(r.date).getTime()) / DAY));
    const checkpoint = Math.floor(days / INTERVAL_DAYS) * INTERVAL_DAYS;
    return { ...r, days, checkpoint };
  });

  useEffect(() => {
    const dismissed = loadDismissed();
    const due = new Set<string>();
    for (const r of withMeta) {
      if (r.checkpoint >= INTERVAL_DAYS && (dismissed[r.saleId] ?? 0) < r.checkpoint) {
        due.add(r.saleId);
      }
    }
    setDueIds(due);
    setOpen(due.size > 0); // auto-open when something new is due
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminders]);

  function snooze() {
    const dismissed = loadDismissed();
    for (const r of withMeta) {
      if (dueIds.has(r.saleId)) dismissed[r.saleId] = r.checkpoint;
    }
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(dismissed));
    } catch {
      /* ignore storage errors */
    }
    setDueIds(new Set());
    setOpen(false);
  }

  if (reminders.length === 0) return null;

  const anyDue = dueIds.size > 0;
  // Show due items first, then the rest; oldest already sorted upstream.
  const sorted = [...withMeta].sort(
    (a, b) => Number(dueIds.has(b.saleId)) - Number(dueIds.has(a.saleId))
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("udhari.remAria")}
        className="btn-ghost relative !px-3"
      >
        <BellIcon width={16} height={16} />
        {anyDue && (
          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 z-20 mt-2 sm:absolute sm:inset-x-auto sm:right-0 sm:w-80 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
            <div className="flex items-center gap-2 border-b border-[var(--border)] bg-rose-50 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                <WalletIcon width={16} height={16} />
              </span>
              <span className="text-sm font-bold text-gray-800">
                {t("udhari.remTitle")}
              </span>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {sorted.map((r) => {
                const isDue = dueIds.has(r.saleId);
                return (
                  <Link
                    key={r.saleId}
                    href={`/udhari/${r.customerId}`}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-50 ${
                      isDue ? "bg-amber-50/60" : ""
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-rose-400 to-rose-600 text-xs font-bold uppercase text-white">
                      {r.identifier}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {r.customerName}
                      </span>
                      <span className="text-xs text-gray-400">
                        {t("udhari.remDaysAgo", { days: r.days })}
                        {isDue && (
                          <span className="ml-1 font-semibold text-rose-500">
                            · {t("udhari.remDue")}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold text-rose-600">
                        {formatINR(r.outstanding)}
                      </span>
                    </span>
                    <ChevronRight width={14} height={14} className="shrink-0 text-gray-300" />
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3">
              <Link
                href="/customers"
                className="text-xs font-semibold text-blue-600 hover:underline"
                onClick={() => setOpen(false)}
              >
                {t("udhari.remView")}
              </Link>
              {anyDue && (
                <button
                  type="button"
                  onClick={snooze}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
                >
                  <CheckIcon width={13} height={13} />
                  {t("udhari.remLater")}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
