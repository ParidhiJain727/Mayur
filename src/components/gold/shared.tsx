"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { categoryLabel, type InventoryCategory } from "@/lib/inventory";
import { ArrowLeft, PlusIcon, TrashIcon } from "@/components/Icons";

/** Category page header: back link, title, stats line and the "+" button. */
export function CategoryHeader({
  category,
  stats,
  onAdd,
}: {
  category: InventoryCategory;
  stats?: React.ReactNode;
  onAdd: () => void;
}) {
  const { t, lang } = useI18n();
  const addLabel = t("inv.add");
  return (
    <div className="space-y-3">
      <Link
        href="/gold"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-900"
      >
        <ArrowLeft width={15} height={15} />
        {t("inv.backToInventory")}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{categoryLabel(category, lang)}</h1>
          {stats && <div className="mt-0.5 text-sm text-gray-500">{stats}</div>}
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="btn-primary h-11 w-11 !p-0 sm:w-auto sm:!px-4"
          aria-label={addLabel}
          title={addLabel}
        >
          <PlusIcon width={20} height={20} />
          <span className="hidden sm:inline">{addLabel}</span>
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  category,
  onAdd,
}: {
  category: InventoryCategory;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
      <p className="font-semibold text-gray-500">{t("inv.empty")}</p>
      <p className="text-sm text-gray-400">{t("inv.emptyHint")}</p>
      <button type="button" onClick={onAdd} className="btn-primary">
        <PlusIcon width={16} height={16} />
        {t("inv.add")}
      </button>
    </div>
  );
}

/** Modal shell shared by the add / edit dialogs. */
export function InventoryModal({
  title,
  subtitle,
  busy,
  error,
  onClose,
  onSubmit,
  onDelete,
  submitLabel,
  hideSubmit,
  headerAction,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: () => void;
  onDelete?: () => void;
  submitLabel?: string;
  /** No submit button — the dialog is read-only (Cancel becomes Close). */
  hideSubmit?: boolean;
  /** Shown at the right of the title (e.g. the "Old gold" switch). */
  headerAction?: React.ReactNode;
  /** Wider dialog (room for side-by-side camera fields). */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm"
        onClick={busy ? undefined : onClose}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className={`relative flex max-h-[92vh] w-full flex-col rounded-2xl bg-white shadow-2xl transition-[max-width] ${
          wide ? "max-w-2xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{title}</h2>
            {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
          </div>
          {headerAction && <div className="pt-0.5">{headerAction}</div>}
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5">{children}</div>

        {error && (
          <div className="mx-6 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-[var(--border)] px-6 py-4">
          {onDelete && (
            <button
              type="button"
              className="btn-ghost !text-red-600"
              onClick={onDelete}
              disabled={busy}
            >
              <TrashIcon width={16} height={16} />
              {t("inv.delete")}
            </button>
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
              {t(hideSubmit ? "common.close" : "common.cancel")}
            </button>
            {!hideSubmit && (
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? t("inv.saving") : (submitLabel ?? t("inv.save"))}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

/** Translate a server error key, falling back to the generic message. */
export function errorText(t: (k: string) => string, key: string): string {
  return key.startsWith("inv.") || key.startsWith("og.") ? t(key) : t("inv.errGeneric");
}

/** Plain number with up to 3 decimals, or an em dash. */
export function fmtQty(n: number | null): string {
  if (n === null) return "—";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(n);
}
