"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { PencilIcon } from "@/components/Icons";

/** yyyy-mm-dd for an <input type="date">, from a stored date, in local time. */
export function toInputDate(v: string | Date | null | undefined): string {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Turn a server-action error key into a message, with a safe fallback. */
export function errorText(t: (k: string) => string, key: string | undefined): string {
  return key && /^(edit|mo|mi|vgi)\./.test(key) ? t(key) : t("mo.errSave");
}

/**
 * A small pencil in the top-right corner of a card. The card needs
 * `relative` on it. Rendered only on owner screens; the server refuses
 * anyone else even if they call the action by hand.
 */
export function EditButton({
  onClick,
  inline = false,
  label,
}: {
  onClick: () => void;
  inline?: boolean;
  label?: string;
}) {
  const { t } = useI18n();
  const text = label ?? t("edit.edit");
  return (
    <button
      type="button"
      onClick={onClick}
      title={text}
      aria-label={text}
      data-edit-button
      className={`z-[1] inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-gray-400 transition hover:border-gray-300 hover:bg-gray-50 hover:text-gray-700 ${
        inline ? "" : "absolute right-3 top-3"
      }`}
    >
      <PencilIcon width={14} height={14} />
    </button>
  );
}

/** Modal frame: title, body, Cancel / Save, busy state and error line. */
export function EditModal({
  title,
  subtitle,
  onClose,
  onSave,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSave: () => Promise<{ ok: boolean; error?: string }>;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await onSave();
      if (res.ok) {
        onClose();
        router.refresh();
        return;
      }
      setError(errorText(t, res.error));
    } catch {
      setError(t("mo.errSave"));
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <form
        onSubmit={submit}
        className={`relative flex max-h-[92vh] w-full flex-col rounded-2xl bg-white shadow-2xl ${
          wide ? "max-w-3xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-6 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600">
            <PencilIcon width={18} height={18} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{title}</h2>
            {subtitle && <p className="truncate text-xs text-gray-500">{subtitle}</p>}
          </div>
        </div>
        <div className="space-y-4 overflow-y-auto px-6 py-5">{children}</div>
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-6 py-4">
          <p className="min-w-0 text-sm text-red-600" role="alert">
            {error}
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "…" : t("edit.save")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}
