"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { recordPayment } from "@/server/actions";
import { formatINR, formatDateIN, todayInputValue } from "@/lib/format";
import {
  PERIOD_CHOICES,
  formatMonths,
  outstandingPeriods,
  runningPeriod,
  type PeriodsPerMonth,
} from "@/lib/interestPeriods";
import CustomerTypeahead, { type CustomerResult } from "@/components/CustomerTypeahead";
import UshinaModal from "@/components/UshinaModal";
import CashSplitFields from "@/components/CashSplitFields";
import { MoneyInIcon, PercentIcon, CoinsIcon, HandshakeIcon } from "@/components/Icons";

interface ActiveCollateral {
  id: string;
  identifier: string;
  amountLended: number;
  borrowingDate: string;
  interestRate: number | null; // agreed rate (% per month) from loan creation
  outstanding: number; // outstanding principal
  monthsPaid: number; // loan months already covered by interest (may be ½ / ⅓ parts)
}

/** Round to 2 decimals and render without trailing zeros ("440", "1.5"). */
function fmt2(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/**
 * Money In — an interest or muddal payment against a collateral. With
 * `vyapari`, the same form for a vyapari girvi: interest is collected by
 * period — half-monthly (default), one-third monthly or monthly — at the
 * agreed monthly rate, and logged on the vyapari's collateral.
 */
export default function MoneyInForm({ vyapari = false }: { vyapari?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [collaterals, setCollaterals] = useState<ActiveCollateral[]>([]);
  const [collateralId, setCollateralId] = useState("");
  const [type, setType] = useState<"INTEREST" | "MUDDAL">("INTEREST");
  const [hardCash, setHardCash] = useState("");
  const [eMoney, setEMoney] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ushinaOpen, setUshinaOpen] = useState(false);

  // Periods per month: normal Money In is always monthly; a vyapari girvi
  // defaults to half-monthly.
  const [perMonth, setPerMonth] = useState<PeriodsPerMonth>(vyapari ? 2 : 1);

  // Interest calculator (INTEREST payments only). `months` = number of periods.
  const [months, setMonths] = useState("1");
  const [rate, setRate] = useState("");
  const [interestAmount, setInterestAmountRaw] = useState("");
  // Which of rate / amount the admin typed last: that one is kept when the
  // period count changes, and the other is recalculated from it.
  const [lastEdited, setLastEdited] = useState<"rate" | "amount">("rate");

  const selected = useMemo(
    () => collaterals.find((c) => c.id === collateralId) ?? null,
    [collaterals, collateralId]
  );
  const principal = selected?.outstanding ?? 0;
  const running = selected ? runningPeriod(selected.borrowingDate, perMonth) : null;
  const totalMonths = running?.count ?? 1; // periods run so far (months when monthly)
  // Normal: months exactly as before. Vyapari: whole periods still unpaid.
  const outstandingMonths = !selected
    ? 0
    : vyapari
      ? outstandingPeriods(selected.borrowingDate, perMonth, selected.monthsPaid)
      : totalMonths - selected.monthsPaid;
  // Muddal (principal) is only accepted once every interest period is paid.
  const muddalBlocked = type === "MUDDAL" && !!selected && outstandingMonths > 0;
  const unit = t(`vg.unit${perMonth}`);

  function calcAmount(m: number, r: number): string {
    return fmt2((principal * r * m) / perMonth / 100);
  }
  function calcRate(m: number, a: number): string {
    return principal > 0 && m > 0 ? fmt2((a * 100 * perMonth) / (principal * m)) : "";
  }

  /** Set the interest amount and re-balance the cash split to match it. */
  function setInterestAmount(v: string, em: string = eMoney) {
    setInterestAmountRaw(v);
    const a = parseFloat(v);
    if (Number.isFinite(a)) {
      setHardCash(fmt2(Math.max(0, a - (parseFloat(em) || 0))));
    }
  }

  // Selecting a collateral resets the calculator to 1 period at its agreed rate.
  useEffect(() => {
    if (!selected) return;
    setMonths("1");
    setLastEdited("rate");
    if (selected.interestRate !== null) {
      setRate(String(selected.interestRate));
      if (type === "INTEREST") {
        setInterestAmount(fmt2((selected.outstanding * selected.interestRate) / perMonth / 100));
      }
    } else {
      setRate("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  /** Vyapari: switch half / one-third / monthly — back to 1 period at the rate. */
  function onPerMonthChange(next: PeriodsPerMonth) {
    if (next === perMonth) return;
    setPerMonth(next);
    setError(null);
    setMonths("1");
    setLastEdited("rate");
    const r = parseFloat(rate);
    if (type === "INTEREST" && Number.isFinite(r)) setInterestAmount(fmt2((principal * r) / next / 100));
  }

  function onMonthsChange(v: string) {
    const n = parseInt(v, 10);
    if (!Number.isFinite(n)) return setMonths(v.replace(/[^0-9]/g, ""));
    const m = Math.min(Math.max(1, n), totalMonths);
    setMonths(String(m));
    const r = parseFloat(rate);
    const a = parseFloat(interestAmount);
    if (lastEdited === "amount" && Number.isFinite(a)) setRate(calcRate(m, a));
    else if (Number.isFinite(r)) setInterestAmount(calcAmount(m, r));
  }
  function onRateChange(v: string) {
    setRate(v);
    setLastEdited("rate");
    const r = parseFloat(v);
    const m = parseInt(months, 10);
    if (Number.isFinite(r) && m > 0) setInterestAmount(calcAmount(m, r));
  }
  function onAmountChange(v: string) {
    setInterestAmount(v);
    setLastEdited("amount");
    const a = parseFloat(v);
    const m = parseInt(months, 10);
    if (Number.isFinite(a) && m > 0) setRate(calcRate(m, a));
  }
  // In INTEREST mode the cash split always balances to the interest amount.
  function onHardCashChange(v: string) {
    setHardCash(v);
    const a = parseFloat(interestAmount);
    if (type === "INTEREST" && Number.isFinite(a)) {
      setEMoney(fmt2(Math.max(0, a - (parseFloat(v) || 0))));
    }
  }
  function onEMoneyChange(v: string) {
    setEMoney(v);
    if (type === "INTEREST" && interestAmount) setInterestAmount(interestAmount, v);
  }
  function onTypeChange(next: "INTEREST" | "MUDDAL") {
    if (next === type) return;
    setType(next);
    setError(null);
    if (next === "INTEREST") {
      const r = parseFloat(rate);
      const m = parseInt(months, 10);
      if (interestAmount) setInterestAmount(interestAmount);
      else if (Number.isFinite(r) && m > 0) setInterestAmount(calcAmount(m, r));
    } else {
      // Don't carry the auto-filled interest figure over into a muddal payment.
      setHardCash("");
      setEMoney("");
    }
  }

  const loadCollaterals = useCallback(
    async (id: string, preselect?: string) => {
      try {
        const res = await fetch(`/api/customers/${id}/collaterals?status=ACTIVE`);
        const data = await res.json();
        const list: ActiveCollateral[] = data.collaterals ?? [];
        setCollaterals(list);
        if (preselect && list.some((c) => c.id === preselect)) {
          setCollateralId(preselect);
        } else if (list.length === 1) {
          setCollateralId(list[0].id);
        } else {
          setCollateralId("");
        }
      } catch {
        setCollaterals([]);
      }
    },
    []
  );

  // Preselect from query params (e.g. coming from a collateral page).
  useEffect(() => {
    const cid = params.get("customerId");
    const nm = params.get("name");
    const colId = params.get("collateralId");
    if (cid) {
      setCustomerId(cid);
      if (nm) setName(nm);
      loadCollaterals(cid, colId ?? undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSelectCustomer(c: CustomerResult) {
    setCustomerId(c.id);
    setName(c.name);
    loadCollaterals(c.id);
  }
  function onNameChange(v: string) {
    setName(v);
    if (customerId) {
      setCustomerId(null);
      setCollaterals([]);
      setCollateralId("");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!collateralId) return setError(t("mi.selectCollateral"));
    if (muddalBlocked) return setError(t("mi.errMuddalMonths"));
    const cash = parseFloat(hardCash) || 0;
    const emoney = parseFloat(eMoney) || 0;
    if (cash < 0 || emoney < 0 || cash + emoney <= 0) return setError(t("mo.errAmount"));

    let m: number | null = null;
    let r: number | null = null;
    if (type === "INTEREST") {
      m = parseInt(months, 10);
      if (!Number.isInteger(m) || m < 1 || m > totalMonths) {
        return setError(t(vyapari ? "vgi.errPeriods" : "mi.errMonths"));
      }
      if (rate.trim()) {
        r = parseFloat(rate);
        if (!Number.isFinite(r) || r < 0 || r > 100) return setError(t("mo.errInterestRate"));
      }
      const a = parseFloat(interestAmount);
      if (!Number.isFinite(a) || a <= 0) return setError(t("mo.errAmount"));
      if (Math.abs(cash + emoney - a) > 0.009) return setError(t("mi.errSplit"));
    }

    setSubmitting(true);
    const res = await recordPayment({
      collateralId,
      type,
      hardCash: cash,
      eMoney: emoney,
      date,
      note: note.trim() || undefined,
      ...(vyapari
        ? { periodsPerMonth: perMonth, periods: m }
        : { months: m }),
      interestRate: r,
    });
    if (res.ok && res.data) {
      router.push(`/collateral/${res.data.collateralId}`);
    } else {
      setSubmitting(false);
      const key = res.ok ? "" : res.error;
      setError(
        key.startsWith("mo.") || key.startsWith("mi.") || key.startsWith("vgi.") ? t(key) : t("mo.errSave")
      );
    }
  }

  const periodsLabel = vyapari ? t(`vgi.periods${perMonth}`) : t("mi.months");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm ${
              vyapari ? "from-indigo-400 to-indigo-600" : "from-emerald-400 to-emerald-600"
            }`}
          >
            <MoneyInIcon />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{t(vyapari ? "vgi.title" : "mi.title")}</h1>
            <p className="text-sm text-gray-500">{t(vyapari ? "vgi.subtitle" : "mi.subtitle")}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            className="btn-ghost border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            onClick={() => setUshinaOpen(true)}
          >
            <HandshakeIcon width={16} height={16} />
            {t("ushina.button")}
          </button>
          {vyapari ? (
            <Link
              href="/money-in"
              className="btn-ghost border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            >
              <MoneyInIcon width={16} height={16} />
              {t("vgi.backToMoneyIn")}
            </Link>
          ) : (
            <Link
              href="/money-in/vyapari"
              className="btn-ghost border border-indigo-300 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-[11px] font-bold text-indigo-700">
                V
              </span>
              {t("vgi.button")}
            </Link>
          )}
        </div>
      </div>

      {ushinaOpen && (
        <UshinaModal direction="IN" onClose={() => setUshinaOpen(false)} />
      )}

      <form onSubmit={onSubmit} className="card space-y-5 p-5">
        <CustomerTypeahead
          kind={vyapari ? "vyapari" : undefined}
          label={t("mi.customer")}
          name={name}
          onNameChange={onNameChange}
          onSelect={onSelectCustomer}
          selectedId={customerId}
          required
          autoFocus
        />

        <div>
          <label className="label">{t("mi.collateral")}</label>
          {!customerId ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-sm text-gray-400">
              {t("mi.selectCustomerFirst")}
            </div>
          ) : collaterals.length === 0 ? (
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
              {t("mi.noActiveCollateral")}
            </div>
          ) : (
            <select
              className="field"
              value={collateralId}
              onChange={(e) => setCollateralId(e.target.value)}
              required
            >
              <option value="">{t("mi.selectCollateral")}</option>
              {collaterals.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.identifier.toUpperCase()} · {t("mi.lentLabel")} {formatINR(c.amountLended)} · {formatDateIN(c.borrowingDate)}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Payment type segmented control */}
        <div>
          <label className="label">{t("mi.paymentType")}</label>
          <div className="grid grid-cols-2 gap-2">
            <TypeButton
              active={type === "INTEREST"}
              onClick={() => onTypeChange("INTEREST")}
              label={t("mi.interest")}
              Icon={PercentIcon}
              accent="violet"
            />
            <TypeButton
              active={type === "MUDDAL"}
              onClick={() => onTypeChange("MUDDAL")}
              label={t("mi.muddal")}
              Icon={CoinsIcon}
              accent="emerald"
            />
          </div>
        </div>

        {/* Vyapari: how interest is collected — half-monthly (default), one-third, monthly */}
        {vyapari && (
          <div data-freq>
            <label className="label">{t("vgi.freq")}</label>
            <div className="grid grid-cols-3 gap-2">
              {PERIOD_CHOICES.map((p) => (
                <button
                  key={p}
                  type="button"
                  data-per-month={p}
                  onClick={() => onPerMonthChange(p)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    perMonth === p
                      ? "border-indigo-400 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-100"
                      : "border-[var(--border)] bg-white text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {t(`vgi.freq${p}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {type === "INTEREST" && selected && (
          <div className="space-y-3 rounded-xl border border-violet-100 bg-violet-50/50 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="label">{periodsLabel}</label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-white text-lg font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    onClick={() => onMonthsChange(String((parseInt(months, 10) || 1) - 1))}
                    disabled={(parseInt(months, 10) || 1) <= 1}
                    aria-label={t(vyapari ? "vgi.less" : "mi.monthsLess")}
                  >
                    −
                  </button>
                  <input
                    id="mi-periods"
                    className="field text-center font-semibold"
                    value={months}
                    onChange={(e) => onMonthsChange(e.target.value)}
                    onBlur={() => !months && onMonthsChange("1")}
                    inputMode="numeric"
                  />
                  <button
                    type="button"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-white text-lg font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                    onClick={() => onMonthsChange(String((parseInt(months, 10) || 0) + 1))}
                    disabled={(parseInt(months, 10) || 1) >= totalMonths}
                    aria-label={t(vyapari ? "vgi.more" : "mi.monthsMore")}
                  >
                    +
                  </button>
                </div>
                <p className="mt-1 text-xs text-gray-400">
                  {t(vyapari ? "vgi.periodsMax" : "mi.monthsMax", { n: totalMonths })}
                </p>
              </div>
              <div>
                <label className="label">{t("mi.rate")}</label>
                <input
                  id="mi-rate"
                  className="field"
                  value={rate}
                  onChange={(e) => onRateChange(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                />
                {selected.interestRate !== null && (
                  <p className="mt-1 text-xs text-gray-400">
                    {t("mi.agreedRate")}: {selected.interestRate}%
                    {parseFloat(rate) !== selected.interestRate && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          className="font-medium text-violet-600 hover:underline"
                          onClick={() => onRateChange(String(selected.interestRate))}
                        >
                          {t("mi.resetRate")}
                        </button>
                      </>
                    )}
                  </p>
                )}
              </div>
              <div>
                <label className="label">{t("mi.interestAmount")}</label>
                <input
                  id="mi-amount"
                  className="field font-semibold"
                  value={interestAmount}
                  onChange={(e) => onAmountChange(e.target.value)}
                  inputMode="decimal"
                  placeholder="0"
                />
                <p className="mt-1 text-xs text-gray-400">
                  {t(vyapari && perMonth > 1 ? `vgi.amountHint${perMonth}` : "mi.interestAmountHint")}
                </p>
              </div>
            </div>
            {vyapari && running ? (
              <p className="text-xs text-gray-500" data-period-summary>
                {t("col.outstanding")}:{" "}
                <span className="font-semibold text-gray-800">{formatINR(principal)}</span>
                {" · "}
                {t("vgi.running")}:{" "}
                <span className="font-semibold text-gray-800">
                  {formatDateIN(running.start)} → {formatDateIN(running.end)}
                </span>
                {" · "}
                {t("vgi.total")}: <span className="font-semibold text-gray-800">{totalMonths}</span>
                {" · "}
                {t("vgi.paidMonths")}:{" "}
                <span className="font-semibold text-gray-800">
                  {formatMonths(selected.monthsPaid)} {t("col.monthsShort")}
                </span>
                {" · "}
                {t("vgi.outstanding")}:{" "}
                <span className="font-semibold text-rose-700">
                  {outstandingMonths} {unit}
                </span>
              </p>
            ) : (
              <p className="text-xs text-gray-500">
                {t("col.outstanding")}:{" "}
                <span className="font-semibold text-gray-800">{formatINR(principal)}</span>
                {" · "}
                {t("col.totalMonths")}:{" "}
                <span className="font-semibold text-gray-800">{totalMonths}</span>
                {" · "}
                {t("col.outstandingMonths")}:{" "}
                <span className="font-semibold text-gray-800">{formatMonths(outstandingMonths)}</span>
              </p>
            )}
          </div>
        )}

        {muddalBlocked && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <div className="font-semibold">{t("mi.muddalBlockedTitle")}</div>
            <div className="mt-0.5">
              {vyapari
                ? t("vgi.muddalBlockedBody", { n: outstandingMonths, unit })
                : t("mi.muddalBlockedBody", { n: formatMonths(outstandingMonths) })}
            </div>
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-violet-700 hover:underline"
              onClick={() => onTypeChange("INTEREST")}
            >
              {t("mi.muddalBlockedAction")} →
            </button>
          </div>
        )}

        <CashSplitFields
          hardCash={hardCash}
          eMoney={eMoney}
          onHardCash={onHardCashChange}
          onEMoney={onEMoneyChange}
        />

        <div>
          <label className="label">{t("mi.date")}</label>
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
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => router.back()}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            className="btn-success"
            disabled={submitting || !collateralId || muddalBlocked}
          >
            <MoneyInIcon width={16} height={16} />
            {submitting ? t("mi.recording") : t("mi.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}

function TypeButton({
  active,
  onClick,
  label,
  Icon,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  Icon: React.ComponentType<{ width?: number; height?: number }>;
  accent: "violet" | "emerald";
}) {
  const activeCls =
    accent === "violet"
      ? "border-violet-400 bg-violet-50 text-violet-700 ring-2 ring-violet-100"
      : "border-emerald-400 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
        active ? activeCls : "border-[var(--border)] bg-white text-gray-600 hover:bg-gray-50"
      }`}
    >
      <Icon width={17} height={17} />
      {label}
    </button>
  );
}
