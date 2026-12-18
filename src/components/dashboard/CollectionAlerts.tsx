"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { PhoneIcon, PinIcon, CheckIcon, ChevronRight } from "@/components/Icons";

export interface CollectionAlertItem {
  customerId: string;
  name: string;
  phone: string | null;
  address: string | null;
  level: "orange" | "red";
  outstandingMonths: number;
}

const SNOOZE_KEY = "collection_alerts_snoozed";
const DAY = 24 * 60 * 60 * 1000;
const INTERVAL_DAYS = 5; // re-alert every 5 days per customer

type Snoozed = Record<string, { at: number; level: "orange" | "red" }>;

function loadSnoozed(): Snoozed {
  try {
    return JSON.parse(localStorage.getItem(SNOOZE_KEY) || "{}") as Snoozed;
  } catch {
    return {};
  }
}

/** A customer is due when never acknowledged, last acknowledged 5+ days ago, or escalated orange → red. */
function isDue(a: CollectionAlertItem, snoozed: Snoozed, now: number): boolean {
  const s = snoozed[a.customerId];
  if (!s) return true;
  if (s.level === "orange" && a.level === "red") return true;
  return now - s.at >= INTERVAL_DAYS * DAY;
}

/**
 * Dashboard alert for customers to call about overdue interest (orange: 4–6
 * outstanding months, red: 7+, both with nothing paid in the last 3 months).
 * Opens by itself when a customer is due; "Remind in 5 days" acknowledges the
 * due ones so they come back 5 days later. Renders nothing when no one is flagged.
 */
export default function CollectionAlerts({ alerts }: { alerts: CollectionAlertItem[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [dueIds, setDueIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const snoozed = loadSnoozed();
    const now = Date.now();
    const due = new Set(alerts.filter((a) => isDue(a, snoozed, now)).map((a) => a.customerId));
    setDueIds(due);
    setOpen(due.size > 0);
  }, [alerts]);

  function snooze() {
    const snoozed = loadSnoozed();
    const now = Date.now();
    for (const a of alerts) {
      if (dueIds.has(a.customerId)) snoozed[a.customerId] = { at: now, level: a.level };
    }
    // Forget customers who are no longer flagged, so they alert afresh if they return.
    for (const id of Object.keys(snoozed)) {
      if (!alerts.some((a) => a.customerId === id)) delete snoozed[id];
    }
    try {
      localStorage.setItem(SNOOZE_KEY, JSON.stringify(snoozed));
    } catch {
      /* ignore storage errors */
    }
    setDueIds(new Set());
    setOpen(false);
  }

  if (alerts.length === 0) return null;

  const anyRed = alerts.some((a) => a.level === "red");
  const dueRed = alerts.some((a) => a.level === "red" && dueIds.has(a.customerId));
  const anyDue = dueIds.size > 0;
  const sorted = [...alerts].sort(
    (a, b) => Number(dueIds.has(b.customerId)) - Number(dueIds.has(a.customerId))
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("alert.aria")}
        className={`btn-ghost relative !px-3 ${
          anyRed
            ? "border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            : "border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100"
        }`}
      >
        <PhoneIcon width={16} height={16} />
        <span className="text-xs font-bold">{alerts.length}</span>
        {anyDue && (
          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                dueRed ? "bg-rose-400" : "bg-orange-400"
              }`}
            />
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                dueRed ? "bg-rose-500" : "bg-orange-500"
              }`}
            />
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 z-20 mt-2 sm:absolute sm:inset-x-auto sm:right-0 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg sm:w-96">
            <div
              className={`border-b border-[var(--border)] px-4 py-3 ${
                anyRed ? "bg-rose-50" : "bg-orange-50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    anyRed ? "bg-rose-100 text-rose-600" : "bg-orange-100 text-orange-600"
                  }`}
                >
                  <PhoneIcon width={16} height={16} />
                </span>
                <span className="text-sm font-bold text-gray-800">{t("alert.title")}</span>
              </div>
              <p className="mt-1 text-xs text-gray-500">{t("alert.subtitle")}</p>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border)]">
              {sorted.map((a) => {
                const red = a.level === "red";
                const due = dueIds.has(a.customerId);
                return (
                  <div
                    key={a.customerId}
                    className={`flex items-start gap-3 border-l-4 px-4 py-3 ${
                      red ? "border-l-rose-500" : "border-l-orange-400"
                    } ${due ? (red ? "bg-rose-50/60" : "bg-orange-50/60") : ""}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <Link
                          href={`/customers/${a.customerId}`}
                          onClick={() => setOpen(false)}
                          className="truncate text-sm font-semibold hover:underline"
                        >
                          {a.name}
                        </Link>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            red ? "bg-rose-100 text-rose-700" : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {t(red ? "alert.red" : "alert.orange")}
                        </span>
                        {due && (
                          <span className="shrink-0 text-[10px] font-semibold uppercase text-gray-400">
                            {t("alert.due")}
                          </span>
                        )}
                      </span>
                      {a.phone ? (
                        <a
                          href={`tel:${a.phone.replace(/\s+/g, "")}`}
                          className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
                        >
                          <PhoneIcon width={13} height={13} /> {a.phone}
                        </a>
                      ) : (
                        <span className="mt-1 block text-xs text-gray-400">{t("alert.noPhone")}</span>
                      )}
                      {a.address && (
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                          <PinIcon width={12} height={12} className="shrink-0" />
                          <span className="truncate">{a.address}</span>
                        </span>
                      )}
                    </span>
                    <Link
                      href={`/customers/${a.customerId}`}
                      onClick={() => setOpen(false)}
                      className="mt-0.5 shrink-0 text-gray-300 hover:text-gray-500"
                      aria-label={a.name}
                    >
                      <ChevronRight width={14} height={14} />
                    </Link>
                  </div>
                );
              })}
            </div>

            {anyDue && (
              <div className="flex justify-end border-t border-[var(--border)] px-4 py-3">
                <button
                  type="button"
                  onClick={snooze}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
                >
                  <CheckIcon width={13} height={13} />
                  {t("alert.later")}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
