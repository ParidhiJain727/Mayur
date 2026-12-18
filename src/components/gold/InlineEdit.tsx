"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { PURITY_PRESETS } from "@/lib/jewellery";

/**
 * In-cell editors for the inventory table. Enter or clicking away saves,
 * Escape cancels. `onSave` resolves to an error message (shown under the
 * input) or null on success; the parent then closes the editor.
 */

export function InlineInput({
  initial,
  type = "text",
  inputMode,
  mono,
  upper,
  alignRight,
  onSave,
  onCancel,
}: {
  initial: string;
  type?: "text" | "date";
  inputMode?: "decimal" | "numeric";
  mono?: boolean;
  upper?: boolean;
  alignRight?: boolean;
  onSave: (value: string) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    if (type === "text") ref.current?.select();
  }, [type]);

  async function commit() {
    if (busy || finished.current) return;
    if (value.trim() === initial.trim()) {
      finished.current = true;
      onCancel();
      return;
    }
    setBusy(true);
    const err = await onSave(value);
    if (err) {
      setBusy(false);
      setError(err);
      ref.current?.focus();
    } else {
      finished.current = true;
    }
  }

  function cancel() {
    finished.current = true;
    onCancel();
  }

  return (
    <div onClick={(e) => e.stopPropagation()} className="min-w-[7rem]">
      <input
        ref={ref}
        type={type}
        inputMode={inputMode}
        value={value}
        readOnly={busy}
        onChange={(e) => setValue(upper ? e.target.value.toUpperCase() : e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
        // After a failed save, clicking away discards the edit instead of retrying.
        onBlur={() => (error ? cancel() : commit())}
        className={`field !rounded-lg !px-2 !py-1.5 ${mono ? "font-mono tracking-wide" : ""} ${
          alignRight ? "text-right" : ""
        } ${busy ? "opacity-60" : ""} ${error ? "!border-red-400 !ring-red-100" : ""}`}
      />
      {error && <p className="mt-1 whitespace-normal text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/**
 * One box per piece of a set (its HUIDs, or its weights), stacked; saves when
 * focus leaves the group.
 */
export function InlineList({
  initial,
  count,
  prefix,
  onSave,
  onCancel,
  kind = "huid",
}: {
  initial: string[];
  count: number;
  prefix: string;
  onSave: (values: string[]) => Promise<string | null>;
  onCancel: () => void;
  kind?: "huid" | "weight";
}) {
  const isHuid = kind === "huid";
  const start = Array.from({ length: count }, (_, i) => initial[i] ?? "");
  const [values, setValues] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
  }, []);

  async function commit() {
    if (busy || finished.current) return;
    if (values.join("\u0000") === start.join("\u0000")) {
      finished.current = true;
      onCancel();
      return;
    }
    setBusy(true);
    const err = await onSave(values);
    if (err) {
      setBusy(false);
      setError(err);
    } else {
      finished.current = true;
    }
  }

  function cancel() {
    finished.current = true;
    onCancel();
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        // Moving between this group's own boxes is not "clicking away".
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        if (error) cancel();
        else commit();
      }}
      className="min-w-[10rem] space-y-1.5"
    >
      {values.map((v, i) => (
        <label key={i} className="flex items-center gap-2">
          <span className="w-10 shrink-0 text-right font-sans text-[11px] font-semibold text-gray-500">
            {prefix}.{i + 1}
          </span>
          <input
            ref={i === 0 ? first : undefined}
            value={v}
            maxLength={isHuid ? 16 : 12}
            inputMode={isHuid ? undefined : "decimal"}
            placeholder={isHuid ? undefined : "0.000"}
            readOnly={busy}
            onChange={(e) => {
              const next = [...values];
              next[i] = isHuid ? e.target.value.toUpperCase() : e.target.value;
              setValues(next);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancel();
              }
            }}
            className={`field !rounded-lg !px-2 !py-1 ${isHuid ? "font-mono tracking-wide" : "text-right"} ${
              busy ? "opacity-60" : ""
            }`}
          />
        </label>
      ))}
      {error && <p className="whitespace-normal font-sans text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/**
 * Purity in a table cell: the preset list (75 / 84 / 91.6 / 99.5 %) or "Other"
 * for a typed value — the same choices as Money Out. Picking a preset saves at
 * once; a typed value saves on Enter or when clicking away.
 */
export function InlinePurity({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (value: string) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [custom, setCustom] = useState(initial !== "" && !PURITY_PRESETS.includes(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);
  const { t } = useI18n();

  async function save(v: string) {
    if (busy || finished.current) return;
    if (v.trim() === initial.trim()) {
      finished.current = true;
      onCancel();
      return;
    }
    setBusy(true);
    const err = await onSave(v);
    if (err) {
      setBusy(false);
      setError(err);
    } else finished.current = true;
  }

  if (custom) {
    return (
      <InlineInput
        initial={PURITY_PRESETS.includes(initial) ? "" : initial}
        inputMode="decimal"
        alignRight
        onSave={async (v) => {
          if (v.trim() === initial.trim()) {
            onCancel();
            return null;
          }
          return onSave(v);
        }}
        onCancel={onCancel}
      />
    );
  }

  return (
    <div onClick={(e) => e.stopPropagation()} className="min-w-[7rem]">
      <select
        autoFocus
        disabled={busy}
        defaultValue={PURITY_PRESETS.includes(initial) ? initial : ""}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "other") setCustom(true);
          else save(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            finished.current = true;
            onCancel();
          }
        }}
        onBlur={() => {
          if (!busy && !finished.current) {
            finished.current = true;
            onCancel();
          }
        }}
        className={`field !rounded-lg !px-2 !py-1.5 ${error ? "!border-red-400" : ""}`}
      >
        <option value="">—</option>
        {PURITY_PRESETS.map((p) => (
          <option key={p} value={p}>
            {p}%
          </option>
        ))}
        <option value="other">{t("mo.purityOther")}</option>
      </select>
      {error && <p className="mt-1 whitespace-normal text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
