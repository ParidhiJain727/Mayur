"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps the dashboard's server data fresh without a manual reload. Money-in
 * (payments, sales) and money-out can be recorded from other tabs/sessions —
 * e.g. the stock manager selling jewellery — so we re-fetch when the tab
 * regains focus/visibility and on a slow interval while it stays open.
 */
export default function AutoRefresh({ intervalMs = 30000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => router.refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    const id = setInterval(onVisible, intervalMs);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(id);
    };
  }, [router, intervalMs]);

  return null;
}
