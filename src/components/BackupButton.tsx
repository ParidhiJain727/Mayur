"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { DownloadIcon } from "@/components/Icons";

export default function BackupButton() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/backup");
      if (!res.ok) throw new Error(String(res.status));

      // Prefer the server-provided filename, fall back to a dated default.
      const disp = res.headers.get("Content-Disposition") ?? "";
      const match = disp.match(/filename="?([^"]+)"?/);
      const filename =
        match?.[1] ?? `crm-mayur-backup-${new Date().toISOString().slice(0, 10)}.html`;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert(t("dash.backupError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={download}
      disabled={busy}
      title={t("dash.backupHint")}
    >
      <DownloadIcon width={16} height={16} />
      {busy ? t("dash.backupGenerating") : t("dash.backup")}
    </button>
  );
}
