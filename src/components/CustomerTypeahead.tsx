"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { SearchIcon, UsersIcon } from "@/components/Icons";
import VyapariBadge from "@/components/VyapariBadge";

export interface CustomerResult {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  birthDate?: string | null;
  anniversaryDate?: string | null;
  isVyapari?: boolean;
  collateralCount: number;
}

export default function CustomerTypeahead({
  label,
  hint,
  name,
  onNameChange,
  onSelect,
  selectedId,
  required,
  autoFocus,
  kind,
}: {
  label: string;
  hint?: string;
  name: string;
  onNameChange: (name: string) => void;
  onSelect: (c: CustomerResult) => void;
  selectedId: string | null;
  required?: boolean;
  autoFocus?: boolean;
  /** Only vyapari customers, only normal ones, or (default) everyone. */
  kind?: "vyapari" | "normal";
}) {
  const { t } = useI18n();
  const [results, setResults] = useState<CustomerResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const skipNextFetch = useRef(false);

  useEffect(() => {
    const q = name.trim();
    if (skipNextFetch.current) {
      skipNextFetch.current = false;
      return;
    }
    if (q.length < 1) {
      setResults([]);
      return;
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/customers/search?q=${encodeURIComponent(q)}${kind ? `&kind=${kind}` : ""}`
        );
        const data = await res.json();
        setResults(data.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(handle);
  }, [name]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <label className="label">{label}</label>
      <div className="relative">
        <SearchIcon
          width={16}
          height={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          className="field pl-9"
          value={name}
          required={required}
          autoFocus={autoFocus}
          autoComplete="off"
          onChange={(e) => {
            onNameChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => name.trim() && setOpen(true)}
          placeholder={t("mo.customerHint")}
        />
        {selectedId && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
            {t("mo.customerExisting")}
          </span>
        )}
      </div>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}

      {open && (loading || results.length > 0) && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
          {loading && results.length === 0 && (
            <div className="px-4 py-3 text-sm text-gray-400">{t("common.loading")}</div>
          )}
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                skipNextFetch.current = true;
                onSelect(c);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                <UsersIcon width={15} height={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 truncate text-sm font-medium text-gray-900">
                  {c.isVyapari && <VyapariBadge />}
                  {c.name}
                </span>
                {c.phone && (
                  <span className="block truncate text-xs text-gray-400">{c.phone}</span>
                )}
              </span>
              <span className="shrink-0 text-xs text-gray-400">
                {t("cust.collateralCount", { count: c.collateralCount })}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
