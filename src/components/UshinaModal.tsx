"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { createUshina } from "@/server/actions";
import { todayInputValue } from "@/lib/format";
import CashSplitFields from "@/components/CashSplitFields";
import { HandshakeIcon, PlusIcon, SearchIcon } from "@/components/Icons";

/**
 * Records an "Ushina" — an interest-free temporary loan to a trusted business
 * partner. Only name, amount and date are required; the note is optional.
 */
export default function UshinaModal({
  onClose,
  direction = "OUT",
}: {
  onClose: () => void;
  /** OUT = loan given (money out); IN = partner repaying (money in). */
  direction?: "OUT" | "IN";
}) {
  const { t } = useI18n();
  const router = useRouter();
  const isIn = direction === "IN";
  const [name, setName] = useState("");
  const [amount, setAmount] = useState(""); // OUT (loan given) — single amount
  const [hardCash, setHardCash] = useState(""); // IN (repayment) — cash portion
  const [eMoney, setEMoney] = useState(""); // IN (repayment) — e-money portion
  const [date, setDate] = useState(todayInputValue());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Partner-name suggestions from previously recorded Ushina entries.
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const nameBoxRef = useRef<HTMLDivElement>(null);
  const skipNextFetch = useRef(false);

  useEffect(() => {
    const q = name.trim();
    if (skipNextFetch.current) {
      skipNextFetch.current = false;
      return;
    }
    if (q.length < 1) {
      setSuggestions([]);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await fetch(`/api/ushina/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSuggestions(data.results ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(handle);
  }, [name]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (nameBoxRef.current && !nameBoxRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError(t("ushina.errName"));

    const cash = parseFloat(hardCash) || 0;
    const emoney = parseFloat(eMoney) || 0;
    const amt = parseFloat(amount) || 0;
    if (isIn) {
      if (cash < 0 || emoney < 0 || cash + emoney <= 0) return setError(t("mo.errAmount"));
    } else if (amt <= 0) {
      return setError(t("mo.errAmount"));
    }

    setSubmitting(true);
    const res = await createUshina({
      name: name.trim(),
      date,
      note: note.trim() || undefined,
      direction,
      ...(isIn ? { hardCash: cash, eMoney: emoney } : { amount: amt }),
    });
    if (res.ok) {
      onClose();
      router.push("/ushina");
      router.refresh();
    } else {
      setSubmitting(false);
      setError(
        res.error?.startsWith("ushina.") || res.error?.startsWith("mo.")
          ? t(res.error)
          : t("mo.errAmount")
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm"
        onClick={submitting ? undefined : onClose}
      />
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <HandshakeIcon />
          </span>
          <div>
            <h2 className="text-lg font-bold">
              {t(isIn ? "ushina.titleIn" : "ushina.title")}
            </h2>
            <p className="text-xs text-gray-500">
              {t(isIn ? "ushina.subtitleIn" : "ushina.subtitle")}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          {t(isIn ? "ushina.bodyIn" : "ushina.body")}
        </div>

        <div className="mt-5 space-y-4">
          <div ref={nameBoxRef} className="relative">
            <label className="label">{t("ushina.name")}</label>
            <div className="relative">
              <SearchIcon
                width={16}
                height={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                className="field pl-9"
                value={name}
                autoComplete="off"
                onChange={(e) => {
                  setName(e.target.value);
                  setShowSuggest(true);
                }}
                onFocus={() => name.trim() && setShowSuggest(true)}
                placeholder={t("ushina.namePlaceholder")}
                autoFocus
                required
              />
            </div>
            {showSuggest && suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      skipNextFetch.current = true;
                      setName(s);
                      setShowSuggest(false);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-500">
                      <HandshakeIcon width={15} height={15} />
                    </span>
                    <span className="truncate text-sm font-medium text-gray-900">
                      {s}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {isIn ? (
            <CashSplitFields
              hardCash={hardCash}
              eMoney={eMoney}
              onHardCash={setHardCash}
              onEMoney={setEMoney}
            />
          ) : (
            <div>
              <label className="label">{t("ushina.amount")}</label>
              <input
                className="field text-lg font-semibold"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                required
              />
            </div>
          )}

          <div>
            <label className="label">{t("ushina.date")}</label>
            <input
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label">
              {t("common.note")}{" "}
              <span className="font-normal text-gray-400">({t("common.optional")})</span>
            </label>
            <input
              className="field"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={onClose}
            disabled={submitting}
          >
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            <PlusIcon width={16} height={16} />
            {submitting
              ? t("ushina.saving")
              : t(isIn ? "ushina.submitIn" : "ushina.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
