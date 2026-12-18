"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { BellIcon, HandshakeIcon, CheckIcon } from "@/components/Icons";

const DISMISS_KEY = "ushina_reminder_dismissed_at";
const INTERVAL_MS = 3 * 24 * 60 * 60 * 1000; // remind again after 3 days

/**
 * Small notification beside the Backup button. When Ushina outstanding isn't 0,
 * it flags a reminder to recover the money — re-nudging every 3 days. Dismissing
 * ("Remind me in 3 days") records the time in localStorage and stays quiet until
 * the interval passes. Nothing renders when nothing is outstanding.
 */
export default function UshinaReminder({
  outstanding,
  given,
  received,
}: {
  outstanding: number;
  given: number;
  received: number;
}) {
  const { t } = useI18n();
  const [due, setDue] = useState(false); // a fresh 3-day reminder is due
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (outstanding <= 0) {
      setDue(false);
      setOpen(false);
      return;
    }
    let last = 0;
    try {
      last = Number(localStorage.getItem(DISMISS_KEY)) || 0;
    } catch {
      last = 0;
    }
    const isDue = Date.now() - last >= INTERVAL_MS;
    setDue(isDue);
    setOpen(isDue); // auto-open when a new reminder cycle is due
  }, [outstanding]);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore storage errors */
    }
    setDue(false);
    setOpen(false);
  }

  // Nothing outstanding → no reminder at all.
  if (outstanding <= 0) return null;

  const pct =
    given > 0 ? Math.min(100, Math.round((received / given) * 100)) : 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("ushina.remAria")}
        className="btn-ghost relative !px-3"
      >
        <BellIcon width={16} height={16} />
        {due && (
          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 z-20 mt-2 sm:absolute sm:inset-x-auto sm:right-0 sm:w-72 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
            <div className="flex items-center gap-2 border-b border-[var(--border)] bg-amber-50 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                <HandshakeIcon width={16} height={16} />
              </span>
              <span className="text-sm font-bold text-gray-800">
                {t("ushina.remTitle")}
              </span>
            </div>

            <div className="px-4 py-3">
              <p className="text-sm text-gray-600">
                {t("ushina.remBody", { amount: formatINR(outstanding) })}
              </p>

              {/* Mini recovered-vs-given bar */}
              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-gray-400">
                  {t("ushina.remRecovered", {
                    inAmt: formatINR(received),
                    outAmt: formatINR(given),
                  })}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <Link
                  href="/ushina"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                  onClick={() => setOpen(false)}
                >
                  {t("ushina.remView")}
                </Link>
                <button
                  type="button"
                  onClick={dismiss}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
                >
                  <CheckIcon width={13} height={13} />
                  {t("ushina.remLater")}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
