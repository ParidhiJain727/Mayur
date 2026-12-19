"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatDateIN, formatINR, formatWeight, todayInputValue } from "@/lib/format";
import { avgPurity, dailyInterest, interestDays, isPartial, sumHoldings, type Holdings } from "@/lib/financier";
import type {
  FinancierGroup,
  FinancierItemRow,
  FinancierPageData,
  VaultCollateral,
} from "@/server/financierQueries";
import { forwardToFinancier, recordFinancierPayment, settleFinancierItem } from "@/server/financierActions";
import { DateText } from "@/components/DateText";
import VyapariBadge from "@/components/VyapariBadge";
import KindToggle, { type Kind } from "@/components/KindToggle";
import CashSplitFields from "@/components/CashSplitFields";
import { FinancierEditButton } from "@/components/edit/FinancierEdit";
import { useRowHover, type TipLine } from "@/components/gold/HuidTooltip";
import {
  HandshakeIcon,
  LockIcon,
  SearchIcon,
  WalletIcon,
  PercentIcon,
  BoxIcon,
  CoinsIcon,
  MoneyOutIcon,
} from "@/components/Icons";

type Tab = "forward" | "active" | "settled";
type T = (k: string, v?: Record<string, string | number>) => string;

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
/** Round to 2 decimals without trailing zeros ("440", "1.5") — as in Money In. */
const fmt2 = (n: number) => String(Math.round(n * 100) / 100);
const weightText = (g: number, s: number, t: T) =>
  [g ? `${formatWeight(g)} ${t("fin.gold").toLowerCase()}` : null, s ? `${formatWeight(s)} ${t("fin.silver").toLowerCase()}` : null]
    .filter(Boolean)
    .join(" · ") || "—";

/** Weight, fine and average purity for one metal; flags pieces that have no purity yet. */
function MetalLine({
  label,
  weight,
  fine,
  covered,
  t,
}: {
  label: string;
  weight: number;
  fine: number;
  covered: number;
  t: T;
}) {
  if (!weight) return null;
  const pur = avgPurity(fine, covered);
  return (
    <div className="text-sm text-gray-700">
      <span className="text-gray-500">{label}</span> <span className="font-bold">{formatWeight(weight)}</span>
      <span className="text-gray-400"> · </span>
      <span className="text-gray-500">{t("fin.fineLabel")}</span>{" "}
      <span className="font-bold">{covered > 0 ? formatWeight(fine) : "—"}</span>
      {pur !== null && <span className="text-gray-500"> · {fmt2(pur)}%</span>}
      {isPartial(weight, covered) && (
        <span
          title={t("fin.partialHint")}
          className="ml-1.5 cursor-help rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 ring-1 ring-amber-200"
        >
          {t("fin.partial")}
        </span>
      )}
    </div>
  );
}

const hold = (rows: Holdings[]) => sumHoldings(rows);

/** Compact "fine (purity%)" for a table cell. */
function fineCell(h: Holdings, t: T) {
  const parts: string[] = [];
  const one = (w: number, fine: number, cov: number, name: string) => {
    if (!w) return;
    const pur = avgPurity(fine, cov);
    parts.push(
      cov > 0
        ? `${formatWeight(fine)}${pur !== null ? ` (${fmt2(pur)}%)` : ""}${isPartial(w, cov) ? " *" : ""}`
        : `— ${name}`
    );
  };
  one(h.goldWeight, h.goldFine, h.goldCovered, t("fin.gold").toLowerCase());
  one(h.silverWeight, h.silverFine, h.silverCovered, t("fin.silver").toLowerCase());
  return parts.length ? parts.join(" · ") : "—";
}

/**
 * Financier: the shop borrowing against collaterals it holds (re-pledging).
 * Forward In-Vault collaterals to a financier; every item (Sr No.) is then its
 * own loan with daily interest at the financier's yearly rate, paid and
 * settled item by item. Items return to the vault when settled.
 */
export default function FinancierView({ data }: { data: FinancierPageData }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("forward");
  const [paying, setPaying] = useState<FinancierItemRow | null>(null);

  const all = data.groups.flatMap((g) => g.items);
  const active = all.filter((i) => i.status === "ACTIVE");
  const settled = all.filter((i) => i.status === "SETTLED");
  const only = (status: "ACTIVE" | "SETTLED") =>
    data.groups
      .map((g) => ({ ...g, items: g.items.filter((i) => i.status === status) }))
      .filter((g) => g.items.length > 0);

  const stats = [
    { label: t("fin.sItemsOut"), value: String(active.length), Icon: HandshakeIcon },
    { label: t("fin.sBorrowed"), value: inr(active.reduce((n, x) => n + x.outstanding, 0)), Icon: WalletIcon },
    { label: t("fin.sInterest"), value: inr(active.reduce((n, x) => n + x.interestDue, 0)), Icon: PercentIcon },
    { label: t("fin.sInVault"), value: String(data.vault.length), Icon: BoxIcon },
  ];

  const tabBtn = (id: Tab, label: string, count: number) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
        tab === id ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {label}
      <span className={`rounded-full px-1.5 text-xs ${tab === id ? "bg-white/20" : "bg-gray-100"}`}>{count}</span>
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-white">
          <HandshakeIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("fin.title")}</h1>
          <p className="text-sm text-gray-500">{t("fin.subtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{s.label}</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                <s.Icon width={16} height={16} />
              </span>
            </div>
            <p className="mt-1 text-xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <HoldingsSummary active={active} vault={data.vault} />

      <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--border)] bg-white p-1">
        {tabBtn("forward", t("fin.tabForward"), data.vault.length)}
        {tabBtn("active", t("fin.tabActive"), active.length)}
        {tabBtn("settled", t("fin.tabSettled"), settled.length)}
      </div>

      {tab === "forward" && (
        <ForwardPanel
          vault={data.vault}
          names={data.financierNames}
          nextItemNo={data.nextItemNo}
          onDone={() => setTab("active")}
        />
      )}
      {tab === "active" &&
        (active.length === 0 ? (
          <Empty text={t("fin.noActive")} />
        ) : (
          <div className="space-y-5">
            <FinancierOverview groups={only("ACTIVE")} />
            {data.groups.filter((g) => g.items.some((i) => i.status === "ACTIVE")).map((g) => (
              <ActiveGroup key={g.name} group={g} onPay={setPaying} />
            ))}
          </div>
        ))}
      {tab === "settled" &&
        (settled.length === 0 ? (
          <Empty text={t("fin.noSettled")} />
        ) : (
          <div className="space-y-5">
            {only("SETTLED").map((g) => (
              <SettledGroup key={g.name} group={g} />
            ))}
          </div>
        ))}

      {paying && <PayItemModal item={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-2 py-14 text-center">
      <p className="font-semibold text-gray-500">{text}</p>
    </div>
  );
}

/** Pick In-Vault collaterals (customers' or vyaparis') and forward them to a financier. */
function ForwardPanel({
  vault,
  names,
  nextItemNo,
  onDone,
}: {
  vault: VaultCollateral[];
  names: string[];
  nextItemNo: Record<string, number>;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);

  const shown = useMemo(
    () =>
      vault.filter(
        (c) =>
          (kind === "all" || (kind === "vyaparis" ? c.isVyapari : !c.isVyapari)) &&
          (!q.trim() || c.customerName.toLowerCase().includes(q.trim().toLowerCase()))
      ),
    [vault, kind, q]
  );
  // Financier Sr Nos. follow the list order (customer, then collateral id).
  const selected = vault.filter((c) => picked.has(c.id));
  const allShownPicked = shown.length > 0 && shown.every((c) => picked.has(c.id));

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <KindToggle kind={kind} onChange={setKind} />
        <div className="relative min-w-[14rem] flex-1">
          <SearchIcon width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="field !py-2 pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("fin.searchVault")} />
        </div>
      </div>

      {vault.length === 0 ? (
        <Empty text={t("fin.noVault")} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-orange-600"
                      checked={allShownPicked}
                      onChange={() =>
                        setPicked((p) => {
                          const n = new Set(p);
                          for (const c of shown) {
                            if (allShownPicked) n.delete(c.id);
                            else n.add(c.id);
                          }
                          return n;
                        })
                      }
                      aria-label={t("fin.selectAll")}
                    />
                  </th>
                  <th className="px-4 py-3">{t("fin.customer")}</th>
                  <th className="px-4 py-3">{t("fin.collateralId")}</th>
                  <th className="px-4 py-3 text-right">{t("fin.gold")}</th>
                  <th className="px-4 py-3 text-right">{t("fin.silver")}</th>
                  <th className="px-4 py-3 text-right">{t("fin.outstanding")}</th>
                  <th className="px-4 py-3">{t("fin.pledgedOn")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {shown.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => toggle(c.id)}
                    className={`cursor-pointer transition ${picked.has(c.id) ? "bg-orange-50/70" : "hover:bg-gray-50"}`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-orange-600"
                        checked={picked.has(c.id)}
                        onChange={() => toggle(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`${c.customerName} ${c.identifier}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {c.customerName}
                        {c.isVyapari && <VyapariBadge />}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/collateral/${c.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-gray-900 px-2 text-xs font-bold uppercase text-white"
                      >
                        {c.identifier}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right">{c.goldWeight ? formatWeight(c.goldWeight) : "—"}</td>
                    <td className="px-4 py-3 text-right">{c.silverWeight ? formatWeight(c.silverWeight) : "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(c.outstanding)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <DateText value={c.borrowingDate} />
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">
                      {t("fin.noMatch")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className="text-sm font-semibold text-gray-700">
          {t("fin.selectedCount", { count: selected.length })}
          {selected.length > 0 && (
            <span className="ml-2 font-normal text-gray-500">
              {weightText(
                selected.reduce((n, c) => n + c.goldWeight, 0),
                selected.reduce((n, c) => n + c.silverWeight, 0),
                t
              )}
              {" · "}
              {t("fin.fineLabel")} {fineCell(hold(selected), t)}
            </span>
          )}
        </span>
        <div className="flex gap-2">
          {selected.length > 0 && (
            <button type="button" className="btn-ghost" onClick={() => setPicked(new Set())}>
              {t("fin.clear")}
            </button>
          )}
          <button
            type="button"
            className="btn-primary !bg-orange-600 hover:!bg-orange-700"
            disabled={selected.length === 0}
            onClick={() => setOpen(true)}
          >
            <HandshakeIcon width={16} height={16} />
            {t("fin.forwardBtn", { count: selected.length })}
          </button>
        </div>
      </div>

      {open && (
        <ForwardModal
          items={selected}
          names={names}
          nextItemNo={nextItemNo}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setPicked(new Set());
            onDone();
          }}
        />
      )}
    </div>
  );
}

function Modal({
  title,
  subtitle,
  busy,
  error,
  submitLabel,
  onClose,
  onSubmit,
  extra,
  children,
}: {
  title: string;
  subtitle?: string;
  busy: boolean;
  error: string | null;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  /** Extra button on the left of the footer (e.g. "Settle"). */
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl"
      >
        <div className="border-b border-[var(--border)] px-6 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
        </div>
        <div className="space-y-4 overflow-y-auto px-6 py-5">{children}</div>
        {error && <div className="mx-6 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">{error}</div>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] px-6 py-4">
          {extra && <div className="mr-auto">{extra}</div>}
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn-primary !bg-orange-600 hover:!bg-orange-700" disabled={busy}>
            {busy ? t("common.saving") : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

function ForwardModal({
  items,
  names,
  nextItemNo,
  onClose,
  onSaved,
}: {
  items: VaultCollateral[];
  names: string[];
  nextItemNo: Record<string, number>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [rate, setRate] = useState("");
  // Each item's own amount from the financier — defaults to that item's loan.
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((c) => [c.id, fmt2(c.amountLended)]))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const total = items.reduce((n, c) => n + (parseFloat(amounts[c.id]) || 0), 0);
  // This financier's next Sr No. (its own series 1, 2, 3 …; a new financier starts at 1).
  const firstNo = nextItemNo[name.trim().toLowerCase()] ?? 1;

  async function submit() {
    setError(null);
    if (!name.trim()) return setError(t("fin.errName"));
    if (items.some((c) => !(parseFloat(amounts[c.id]) > 0))) return setError(t("fin.errItemAmount"));
    if (rate.trim() === "" || !(parseFloat(rate) >= 0)) return setError(t("fin.errRate"));
    setBusy(true);
    const res = await forwardToFinancier({
      financierName: name,
      date,
      interestRate: rate,
      items: items.map((c) => ({ collateralId: c.id, amount: amounts[c.id] })),
    });
    if (res.ok) {
      router.refresh();
      onSaved();
    } else {
      setBusy(false);
      setError(res.error.startsWith("fin.") ? t(res.error) : t("fin.errGeneric"));
    }
  }

  return (
    <Modal
      title={t("fin.forwardTitle")}
      subtitle={t("fin.forwardSubtitle", { count: items.length })}
      busy={busy}
      error={error}
      submitLabel={t("fin.forwardSubmit")}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="fin-name">{t("fin.financierName")}</label>
          <input
            id="fin-name"
            className="field"
            list="fin-names"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("fin.namePlaceholder")}
            autoComplete="off"
            autoFocus
          />
          <datalist id="fin-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="fin-date">{t("fin.date")}</label>
          <input id="fin-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="fin-rate">{t("fin.ratePa")}</label>
          <input
            id="fin-rate"
            className="field"
            inputMode="decimal"
            placeholder="0"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-gray-400">{t("fin.rateHintPa")}</p>

      <div>
        <p className="label">{t("fin.preview")}</p>
        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2">{t("fin.customer")}</th>
                <th className="px-3 py-2">{t("fin.originalId")}</th>
                <th className="px-3 py-2 text-center">→</th>
                <th className="px-3 py-2">{t("fin.financierItem")}</th>
                <th className="px-3 py-2 text-right">{t("fin.weight")}</th>
                <th className="px-3 py-2 text-right">{t("fin.itemAmount")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {items.map((c, i) => (
                <tr key={c.id} data-map-row={i}>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1.5">
                      {c.customerName}
                      {c.isVyapari && <VyapariBadge />}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono font-bold uppercase">{c.identifier}</td>
                  <td className="px-3 py-2 text-center text-gray-400">→</td>
                  <td className="px-3 py-2 font-mono font-bold text-orange-700">{firstNo + i}</td>
                  <td className="px-3 py-2 text-right text-xs text-gray-600">{weightText(c.goldWeight, c.silverWeight, t)}</td>
                  <td className="px-3 py-1.5 text-right">
                    <input
                      className="field !w-32 !py-1.5 text-right font-semibold"
                      inputMode="decimal"
                      value={amounts[c.id] ?? ""}
                      onChange={(e) => setAmounts((a) => ({ ...a, [c.id]: e.target.value }))}
                      aria-label={`${t("fin.itemAmount")} ${c.customerName} ${c.identifier}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-bold">
              <tr>
                <td colSpan={5} className="px-3 py-2">{t("fin.totalReceived")}</td>
                <td className="px-3 py-2 text-right" data-total>{formatINR(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-1 text-xs text-gray-400">{t("fin.itemAmountHint")}</p>
      </div>
    </Modal>
  );
}

/** Hover lines for an item: its previous interest / muddal payments + totals. */
function paymentLines(it: FinancierItemRow, t: ReturnType<typeof useI18n>["t"]): TipLine[] {
  const lines: TipLine[] = [{ label: t("fin.hoverTitle", { sr: it.srNo }), heading: true }];
  if (it.payments.length === 0) lines.push({ label: t("fin.noPaymentsYet") });
  for (const p of it.payments) {
    const what =
      p.type === "INTEREST"
        ? `${t("mi.interest")}${p.days ? ` · ${t("fin.daysCount", { count: p.days })}` : ""}${
            p.interestRate !== null ? ` @ ${p.interestRate}%` : ""
          }`
        : t("mi.muddal");
    lines.push({
      label: `${formatDateIN(p.date)} · ${what}`,
      huid: formatINR(p.amount),
      note: p.eMoney > 0 ? t("pay.inclEmoney", { amount: formatINR(p.eMoney) }) : p.note ?? undefined,
    });
  }
  if (it.payments.length > 0) {
    lines.push({
      label: t("fin.interestPaidCol"),
      huid: formatINR(it.interestPaid),
      note: t("fin.daysCount", { count: it.daysPaid }),
      rule: true,
    });
    lines.push({ label: t("fin.muddalPaid"), huid: formatINR(it.muddalPaid) });
  }
  if (it.status === "SETTLED") {
    lines.push({ label: `${t("fin.tagSettled")} ${formatDateIN(it.settledAt)} · ${nowText(it, t)}`, rule: true });
  }
  return lines;
}

/** Where a settled item's collateral is now. */
function nowText(it: FinancierItemRow, t: ReturnType<typeof useI18n>["t"]): string {
  if (it.collateralNow === "WITH_FINANCIER") return t("fin.nowWith", { name: it.nowWith ?? "" });
  if (it.collateralNow === "RETURNED") return t("fin.nowReturned");
  return t("fin.inVault");
}

/** "Settled · In Vault" tag for a settled item. */
function SettledTag({ it }: { it: FinancierItemRow }) {
  const { t } = useI18n();
  const tone =
    it.collateralNow === "VAULT"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : it.collateralNow === "WITH_FINANCIER"
        ? "bg-orange-50 text-orange-700 ring-orange-200"
        : "bg-gray-100 text-gray-600 ring-gray-200";
  return (
    <span
      data-settled-tag
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${tone}`}
    >
      <LockIcon width={12} height={12} />
      {t("fin.tagSettled")} · {nowText(it, t)}
    </span>
  );
}

const rowHold = (r: Holdings & { goldWeight: number; silverWeight: number }): Holdings => r;

function SummaryCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <div className="mt-1 space-y-0.5">{children}</div>
    </div>
  );
}

/** Second row of cards: what is owed, and how much metal is out / in the vault. */
function HoldingsSummary({ active, vault }: { active: FinancierItemRow[]; vault: VaultCollateral[] }) {
  const { t } = useI18n();
  const out = hold(active);
  const inVault = hold(vault);
  const owed = active.reduce((n, x) => n + x.outstanding, 0);
  const due = active.reduce((n, x) => n + x.interestDue, 0);
  const none = <p className="text-sm text-gray-400">—</p>;
  const lines = (h: Holdings, metal: "gold" | "silver" | "both") => (
    <>
      {(metal === "gold" || metal === "both") && (
        <MetalLine label={t("fin.gold")} weight={h.goldWeight} fine={h.goldFine} covered={h.goldCovered} t={t} />
      )}
      {(metal === "silver" || metal === "both") && (
        <MetalLine label={t("fin.silver")} weight={h.silverWeight} fine={h.silverFine} covered={h.silverCovered} t={t} />
      )}
    </>
  );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SummaryCard label={t("fin.sTotalDue")}>
        <p className="text-xl font-bold">{inr(owed + due)}</p>
        <p className="text-xs text-gray-500">
          {t("fin.sTotalDueSub", { principal: inr(owed), interest: inr(due) })}
        </p>
      </SummaryCard>
      <SummaryCard label={t("fin.sGoldOut")}>{out.goldWeight ? lines(out, "gold") : none}</SummaryCard>
      <SummaryCard label={t("fin.sSilverOut")}>{out.silverWeight ? lines(out, "silver") : none}</SummaryCard>
      <SummaryCard label={t("fin.sVaultHold")}>
        {inVault.goldWeight || inVault.silverWeight ? lines(inVault, "both") : none}
      </SummaryCard>
    </div>
  );
}

/** One row per financier plus a grand total: metal held, fine, rate and money owed. */
function FinancierOverview({ groups }: { groups: FinancierGroup[] }) {
  const { t } = useI18n();
  const rows = groups.map((g) => {
    const open = g.items.filter((i) => i.status === "ACTIVE");
    const owed = open.reduce((n, i) => n + i.outstanding, 0);
    const due = open.reduce((n, i) => n + i.interestDue, 0);
    const rate = owed > 0 ? open.reduce((n, i) => n + i.outstanding * i.ratePa, 0) / owed : 0;
    return { name: g.name, count: open.length, h: hold(open), owed, due, rate };
  });
  if (rows.length === 0) return null;
  const all = hold(rows.map((r) => r.h));
  const owedAll = rows.reduce((n, r) => n + r.owed, 0);
  const dueAll = rows.reduce((n, r) => n + r.due, 0);
  const rateAll = owedAll > 0 ? rows.reduce((n, r) => n + r.owed * r.rate, 0) / owedAll : 0;
  const metal = (w: number, fine: number, cov: number) => {
    if (!w) return <span className="text-gray-300">—</span>;
    const pur = avgPurity(fine, cov);
    return (
      <>
        <span className="font-semibold">{formatWeight(fine)}</span>
        {pur !== null && <span className="ml-1 text-xs text-gray-400">({fmt2(pur)}%)</span>}
        {isPartial(w, cov) && <span title={t("fin.partialHint")} className="ml-1 cursor-help text-amber-600">*</span>}
      </>
    );
  };
  const cell = "whitespace-nowrap px-3 py-2.5 text-right";
  return (
    <div className="card overflow-hidden" data-overview>
      <div className="border-b border-[var(--border)] px-5 py-3">
        <h3 className="font-bold">{t("fin.overviewTitle")}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">{t("fin.financierCol")}</th>
              <th className="px-3 py-2 text-right">{t("fin.itemsCol")}</th>
              <th className="px-3 py-2 text-right">{t("fin.gold")}</th>
              <th className="px-3 py-2 text-right">{t("fin.goldFineCol")}</th>
              <th className="px-3 py-2 text-right">{t("fin.silver")}</th>
              <th className="px-3 py-2 text-right">{t("fin.silverFineCol")}</th>
              <th className="px-3 py-2 text-right">{t("fin.avgRate")}</th>
              <th className="px-3 py-2 text-right">{t("fin.principalOut")}</th>
              <th className="px-3 py-2 text-right">{t("fin.interestDue")}</th>
              <th className="px-3 py-2 text-right">{t("fin.totalDue")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="px-3 py-2.5 font-semibold">{r.name}</td>
                <td className={cell}>{r.count}</td>
                <td className={cell}>{r.h.goldWeight ? formatWeight(r.h.goldWeight) : <span className="text-gray-300">—</span>}</td>
                <td className={cell}>{metal(r.h.goldWeight, r.h.goldFine, r.h.goldCovered)}</td>
                <td className={cell}>{r.h.silverWeight ? formatWeight(r.h.silverWeight) : <span className="text-gray-300">—</span>}</td>
                <td className={cell}>{metal(r.h.silverWeight, r.h.silverFine, r.h.silverCovered)}</td>
                <td className={cell}>{fmt2(r.rate)}%</td>
                <td className={`${cell} font-semibold`}>{formatINR(r.owed)}</td>
                <td className={`${cell} font-semibold text-orange-700`}>{formatINR(r.due)}</td>
                <td className={`${cell} font-bold`}>{formatINR(r.owed + r.due)}</td>
              </tr>
            ))}
          </tbody>
          {rows.length > 1 && (
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50 font-bold">
                <td className="px-3 py-2.5">{t("fin.totalRow")}</td>
                <td className={cell}>{rows.reduce((n, r) => n + r.count, 0)}</td>
                <td className={cell}>{all.goldWeight ? formatWeight(all.goldWeight) : "—"}</td>
                <td className={cell}>{metal(all.goldWeight, all.goldFine, all.goldCovered)}</td>
                <td className={cell}>{all.silverWeight ? formatWeight(all.silverWeight) : "—"}</td>
                <td className={cell}>{metal(all.silverWeight, all.silverFine, all.silverCovered)}</td>
                <td className={cell}>{fmt2(rateAll)}%</td>
                <td className={cell}>{formatINR(owedAll)}</td>
                <td className={`${cell} text-orange-700`}>{formatINR(dueAll)}</td>
                <td className={cell}>{formatINR(owedAll + dueAll)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

/** All of a financier's active items (Sr Nos.) together, each its own loan. */
function ActiveGroup({ group, onPay }: { group: FinancierGroup; onPay: (i: FinancierItemRow) => void }) {
  const { t } = useI18n();
  const open = group.items.filter((i) => i.status === "ACTIVE");
  const closed = group.items.length - open.length;
  const owed = open.reduce((n, i) => n + i.outstanding, 0);
  const due = open.reduce((n, i) => n + i.interestDue, 0);
  const h = hold(open);
  const hover = useRowHover({ large: true });
  return (
    <div className="card overflow-hidden" data-financier={group.name}>
      {hover.tip}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] p-5">
        <div>
          <h3 className="text-lg font-bold">{group.name}</h3>
          <p className="text-sm text-gray-500">
            {closed > 0
              ? t("fin.groupItemsSplit", { open: open.length, settled: closed })
              : t("fin.groupItems", { count: group.items.length })}
          </p>
          <div className="mt-1.5 space-y-0.5">
            <MetalLine label={t("fin.gold")} weight={h.goldWeight} fine={h.goldFine} covered={h.goldCovered} t={t} />
            <MetalLine label={t("fin.silver")} weight={h.silverWeight} fine={h.silverFine} covered={h.silverCovered} t={t} />
          </div>
        </div>
        <div className="flex flex-wrap gap-5 text-right text-sm">
          <div>
            <div className="text-xs text-gray-500">{t("fin.principalOut")}</div>
            <div className="font-bold">{formatINR(owed)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">{t("fin.interestDue")}</div>
            <div className="font-bold text-orange-700">{formatINR(due)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">{t("fin.totalDue")}</div>
            <div className="text-lg font-bold">{formatINR(owed + due)}</div>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1160px] text-sm">
          <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">{t("fin.srNo")}</th>
              <th className="px-3 py-2">{t("fin.customer")}</th>
              <th className="px-3 py-2">{t("fin.originalId")}</th>
              <th className="px-3 py-2 text-right">{t("fin.weight")}</th>
              <th className="px-3 py-2 text-right">{t("col.fine")}</th>
              <th className="px-3 py-2">{t("fin.borrowedOn")}</th>
              <th className="px-3 py-2 text-right">{t("fin.ratePaShort")}</th>
              <th className="px-3 py-2 text-right">{t("fin.principalOut")}</th>
              <th className="px-3 py-2 text-right">{t("fin.dueDays")}</th>
              <th className="px-3 py-2 text-right">{t("fin.interestDue")}</th>
              <th className="px-3 py-2 text-right">{t("fin.totalDue")}</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {group.items.map((it) =>
              it.status === "SETTLED" ? (
                <tr
                  key={it.id}
                  data-item={it.srNo}
                  data-settled
                  className="cursor-help bg-gray-50/80 text-gray-500 hover:bg-gray-100/70"
                  {...hover.bind(paymentLines(it, t))}
                >
                  <td className="px-3 py-2.5 font-mono font-bold text-gray-400">{it.srNo}</td>
                  <td className="px-3 py-2.5">
                    <Link href={`/customers/${it.customerId}`} className="flex items-center gap-1.5 hover:underline">
                      {it.customerName}
                      {it.isVyapari && <VyapariBadge />}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">
                    <Link href={`/collateral/${it.collateralId}`} className="font-mono font-bold uppercase hover:underline">
                      {it.identifier}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs">
                    {weightText(it.goldWeight, it.silverWeight, t)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs">{fineCell(rowHold(it), t)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <DateText value={it.date} />
                  </td>
                  <td className="px-3 py-2.5 text-right">{it.ratePa}%</td>
                  <td className="px-3 py-2.5 text-right text-gray-400">—</td>
                  <td colSpan={4} className="px-4 py-2 text-right">
                    <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                      <span className="whitespace-nowrap text-xs">
                        {t("fin.settledOnLabel")} <DateText value={it.settledAt} />
                      </span>
                      <SettledTag it={it} />
                    </span>
                  </td>
                </tr>
              ) : (
              <tr key={it.id} data-item={it.srNo} className="cursor-help hover:bg-orange-50/40" {...hover.bind(paymentLines(it, t))}>
                <td className="px-3 py-2.5 font-mono font-bold text-orange-700">{it.srNo}</td>
                <td className="px-3 py-2.5">
                  <Link href={`/customers/${it.customerId}`} className="flex items-center gap-1.5 hover:underline">
                    {it.customerName}
                    {it.isVyapari && <VyapariBadge />}
                  </Link>
                </td>
                <td className="px-3 py-2.5">
                  <Link href={`/collateral/${it.collateralId}`} className="font-mono font-bold uppercase hover:underline">
                    {it.identifier}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs text-gray-600">
                  {weightText(it.goldWeight, it.silverWeight, t)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs text-gray-600">{fineCell(rowHold(it), t)}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <DateText value={it.date} />
                </td>
                <td className="px-3 py-2.5 text-right">{it.ratePa}%</td>
                <td className="px-3 py-2.5 text-right font-semibold">{formatINR(it.outstanding)}</td>
                <td className="px-3 py-2.5 text-right">
                  <span className={it.dueDays > 0 ? "font-bold text-rose-700" : "text-gray-400"}>{it.dueDays}</span>
                  {it.daysPaid > 0 && (
                    <span className="ml-1 text-xs text-gray-400">({t("fin.paidDays", { count: it.daysPaid })})</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-semibold text-orange-700">{formatINR(it.interestDue)}</td>
                <td className="px-3 py-2.5 text-right font-bold">{formatINR(it.outstanding + it.interestDue)}</td>
                <td className="px-4 py-2 text-right">
                  <span className="inline-flex items-center gap-2">
                  <FinancierEditButton
                    item={{
                      id: it.id,
                      srNo: it.srNo,
                      financierName: it.financierName,
                      customerName: it.customerName,
                      identifier: it.identifier,
                      date: it.date,
                      ratePa: it.ratePa,
                      principal: it.principal,
                    }}
                  />
                  <button
                    type="button"
                    className="btn-danger whitespace-nowrap !px-3 !py-1.5 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      hover.hide();
                      onPay(it);
                    }}
                  >
                    <MoneyOutIcon width={14} height={14} />
                    {t("fin.payBtn")}
                    {it.payments.length > 0 && (
                      <span className="rounded-full bg-white/25 px-1.5">{it.payments.length}</span>
                    )}
                  </button>
                  </span>
                </td>
              </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** A financier's settled items. */
function SettledGroup({ group }: { group: FinancierGroup }) {
  const { t } = useI18n();
  const hover = useRowHover({ large: true });
  return (
    <div className="card overflow-hidden" data-financier={group.name}>
      {hover.tip}
      <div className="border-b border-[var(--border)] p-5">
        <h3 className="text-lg font-bold">{group.name}</h3>
        <p className="text-sm text-gray-500">{t("fin.groupItems", { count: group.items.length })}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1060px] text-sm">
          <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-2">{t("fin.srNo")}</th>
              <th className="px-4 py-2">{t("fin.customer")}</th>
              <th className="px-4 py-2">{t("fin.originalId")}</th>
              <th className="px-4 py-2">{t("fin.borrowedOn")}</th>
              <th className="px-4 py-2">{t("fin.settledOnLabel")}</th>
              <th className="px-4 py-2 text-right">{t("fin.days")}</th>
              <th className="px-4 py-2 text-right">{t("fin.principal")}</th>
              <th className="px-4 py-2 text-right">{t("fin.muddalPaid")}</th>
              <th className="px-4 py-2 text-right">{t("fin.interestPaidCol")}</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {group.items.map((it) => (
              <tr key={it.id} data-item={it.srNo} className="cursor-help hover:bg-emerald-50/40" {...hover.bind(paymentLines(it, t))}>
                <td className="px-4 py-2.5 font-mono font-bold text-orange-700">{it.srNo}</td>
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-1.5">
                    {it.customerName}
                    {it.isVyapari && <VyapariBadge />}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono font-bold uppercase">{it.identifier}</td>
                <td className="whitespace-nowrap px-4 py-2.5"><DateText value={it.date} /></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-emerald-700">{it.settledAt ? <DateText value={it.settledAt} /> : "—"}</td>
                <td className="px-4 py-2.5 text-right">{it.daysElapsed}</td>
                <td className="px-4 py-2.5 text-right">{formatINR(it.principal)}</td>
                <td className="px-4 py-2.5 text-right">{formatINR(it.muddalPaid)}</td>
                <td className="px-4 py-2.5 text-right text-orange-700">{formatINR(it.interestPaid)}</td>
                <td className="px-4 py-2.5 text-right">
                  <SettledTag it={it} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Money Out for one item (Sr No.) — a customer's Money In in reverse, per day:
 * interest = outstanding × rate% (per year) × days ÷ 365 (rate ↔ amount linked,
 * cash + e-money must match); muddal only once no interest day is due. The item
 * is settled from here too. Shows the item's payment log.
 */
function PayItemModal({ item, onClose }: { item: FinancierItemRow; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const principal = item.outstanding;
  const [date, setDate] = useState(todayInputValue());
  // Days due as of the payment date (borrowing → that date, less days already paid).
  const dueOn = (d: string) => Math.max(0, interestDays(item.date, `${d}T12:00:00`) - item.daysPaid);
  const dueDays = dueOn(date);
  const startDays = Math.max(1, dueDays);

  const [type, setType] = useState<"INTEREST" | "MUDDAL">("INTEREST");
  const [days, setDays] = useState(String(startDays));
  const [rate, setRate] = useState(String(item.ratePa));
  const first = fmt2(dailyInterest(principal, item.ratePa, dueDays));
  const [interestAmount, setInterestAmountRaw] = useState(first);
  const [lastEdited, setLastEdited] = useState<"rate" | "amount">("rate");
  const [hardCash, setHardCash] = useState(first);
  const [eMoney, setEMoney] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const muddalBlocked = type === "MUDDAL" && dueDays > 0;
  const calcAmount = (d: number, r: number) => fmt2(dailyInterest(principal, r, d));
  const calcRate = (d: number, a: number) => (principal > 0 && d > 0 ? fmt2((a * 36500) / (principal * d)) : "");

  function setInterestAmount(v: string, em: string = eMoney) {
    setInterestAmountRaw(v);
    const a = parseFloat(v);
    if (Number.isFinite(a)) setHardCash(fmt2(Math.max(0, a - (parseFloat(em) || 0))));
  }
  function applyDays(n: number, max: number) {
    const d = Math.min(Math.max(1, n), Math.max(1, max));
    setDays(String(d));
    const r = parseFloat(rate);
    const a = parseFloat(interestAmount);
    if (lastEdited === "amount" && Number.isFinite(a)) setRate(calcRate(d, a));
    else if (Number.isFinite(r)) setInterestAmount(calcAmount(d, r));
  }
  function onDaysChange(v: string) {
    const n = parseInt(v, 10);
    if (!Number.isFinite(n)) return setDays(v.replace(/[^0-9]/g, ""));
    applyDays(n, dueDays);
  }
  function onDateChange(v: string) {
    setDate(v);
    // A new date changes the days due: pay them all by default.
    const due = dueOn(v);
    if (type === "INTEREST") applyDays(due, due);
  }
  function onRateChange(v: string) {
    setRate(v);
    setLastEdited("rate");
    const r = parseFloat(v);
    const d = parseInt(days, 10);
    if (Number.isFinite(r) && d > 0) setInterestAmount(calcAmount(d, r));
  }
  function onAmountChange(v: string) {
    setInterestAmount(v);
    setLastEdited("amount");
    const a = parseFloat(v);
    const d = parseInt(days, 10);
    if (Number.isFinite(a) && d > 0) setRate(calcRate(d, a));
  }
  function onHardCashChange(v: string) {
    setHardCash(v);
    const a = parseFloat(interestAmount);
    if (type === "INTEREST" && Number.isFinite(a)) setEMoney(fmt2(Math.max(0, a - (parseFloat(v) || 0))));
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
      const d = parseInt(days, 10);
      if (interestAmount) setInterestAmount(interestAmount);
      else if (Number.isFinite(r) && d > 0) setInterestAmount(calcAmount(d, r));
    } else {
      setHardCash(fmt2(principal)); // default: pay off what's still owed
      setEMoney("");
    }
  }

  async function submit() {
    setError(null);
    if (muddalBlocked) return setError(t("fin.errMuddalDays"));
    const cash = parseFloat(hardCash) || 0;
    const emoney = parseFloat(eMoney) || 0;
    if (cash < 0 || emoney < 0 || cash + emoney <= 0) return setError(t("fin.errAmount"));
    let d: number | null = null;
    let r: number | null = null;
    if (type === "INTEREST") {
      if (dueDays === 0) return setError(t("fin.errNoDaysDue"));
      d = parseInt(days, 10);
      if (!Number.isInteger(d) || d < 1 || d > dueDays) return setError(t("fin.errDays"));
      if (rate.trim()) {
        r = parseFloat(rate);
        if (!Number.isFinite(r) || r < 0 || r > 999) return setError(t("fin.errRate"));
      }
      const a = parseFloat(interestAmount);
      if (!Number.isFinite(a) || a <= 0) return setError(t("fin.errAmount"));
      if (Math.abs(cash + emoney - a) > 0.009) return setError(t("mi.errSplit"));
    } else if (cash + emoney > principal + 0.009) {
      return setError(t("fin.errMuddalOver"));
    }
    setBusy(true);
    const res = await recordFinancierPayment({
      mappingId: item.id,
      type,
      hardCash: cash,
      eMoney: emoney,
      date,
      note,
      days: d,
      interestRate: r,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(res.error.startsWith("fin.") || res.error.startsWith("mi.") ? t(res.error) : t("fin.errGeneric"));
    }
  }

  async function settle() {
    setError(null);
    const interestLeft = Math.round(dailyInterest(principal, item.ratePa, dueDays) * 100) / 100;
    const unpaid = principal > 0.009 || dueDays > 0;
    const ok = window.confirm(
      unpaid
        ? t("fin.settleItemUnpaid", { sr: item.srNo, amount: formatINR(principal), days: dueDays, interest: formatINR(interestLeft) })
        : t("fin.settleItemConfirm", { sr: item.srNo })
    );
    if (!ok) return;
    setBusy(true);
    const res = await settleFinancierItem({ mappingId: item.id, date });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(res.error.startsWith("fin.") ? t(res.error) : t("fin.errGeneric"));
    }
  }

  const typeBtn = (id: "INTEREST" | "MUDDAL", label: string, Icon: typeof PercentIcon, on: string) => (
    <button
      type="button"
      onClick={() => onTypeChange(id)}
      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
        type === id ? on : "border-[var(--border)] bg-white text-gray-600 hover:bg-gray-50"
      }`}
    >
      <Icon width={16} height={16} />
      {label}
    </button>
  );

  return (
    <Modal
      title={t("fin.payItemTitle", { name: item.financierName, sr: item.srNo })}
      subtitle={`${item.customerName} · ${item.identifier.toUpperCase()} · ${t("fin.borrowedOn")} ${new Date(item.date).toLocaleDateString("en-GB").replace(/\//g, "-")}`}
      busy={busy}
      error={error}
      submitLabel={t("fin.paySubmit")}
      onClose={onClose}
      onSubmit={submit}
      extra={
        <button type="button" className="btn-success" onClick={settle} disabled={busy}>
          <LockIcon width={16} height={16} />
          {t("fin.settleItem", { sr: item.srNo })}
        </button>
      }
    >
      <p className="rounded-xl bg-gray-50 px-4 py-2.5 text-xs text-gray-600" data-summary>
        {t("fin.principalOut")}: <b className="text-gray-900">{formatINR(principal)}</b>
        {" · "}
        {t("fin.ratePaShort")}: <b className="text-gray-900">{item.ratePa}%</b>
        {" · "}
        {t("fin.daysSince")}: <b className="text-gray-900">{interestDays(item.date, `${date}T12:00:00`)}</b>
        {" · "}
        {t("fin.paidDaysLabel")}: <b className="text-gray-900">{item.daysPaid}</b>
        {" · "}
        {t("fin.dueDays")}: <b className="text-rose-700">{dueDays}</b>
      </p>

      {item.payments.length > 0 && (
        <div data-payments>
          <p className="label">{t("fin.paymentsLog")}</p>
          <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] text-sm">
            {item.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="text-gray-600">
                  <DateText value={p.date} /> ·{" "}
                  {p.type === "INTEREST" ? (
                    <span className="font-semibold text-violet-700">
                      {t("mi.interest")}
                      {p.days ? ` · ${t("fin.daysCount", { count: p.days })}` : ""}
                      {p.interestRate !== null ? ` @ ${p.interestRate}%` : ""}
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-700">{t("mi.muddal")}</span>
                  )}
                  {p.note && <span className="text-gray-400"> · {p.note}</span>}
                </span>
                <span className="font-semibold text-red-600">
                  −{formatINR(p.amount)}
                  {p.eMoney > 0 && (
                    <span className="ml-1 text-xs font-normal text-gray-400">
                      ({t("pay.inclEmoney", { amount: formatINR(p.eMoney) })})
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <label className="label">{t("mi.paymentType")}</label>
        <div className="grid grid-cols-2 gap-2">
          {typeBtn("INTEREST", t("mi.interest"), PercentIcon, "border-violet-300 bg-violet-50 text-violet-700")}
          {typeBtn("MUDDAL", t("mi.muddal"), CoinsIcon, "border-emerald-300 bg-emerald-50 text-emerald-700")}
        </div>
      </div>

      {type === "INTEREST" && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-violet-100 bg-violet-50/50 p-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="pay-days">{t("fin.days")}</label>
            <input
              id="pay-days"
              className="field text-center font-semibold"
              value={days}
              onChange={(e) => onDaysChange(e.target.value)}
              onBlur={() => !days && onDaysChange("1")}
              inputMode="numeric"
            />
            <p className="mt-1 text-xs text-gray-400">{t("fin.daysMax", { n: dueDays })}</p>
          </div>
          <div>
            <label className="label" htmlFor="pay-rate">{t("fin.ratePa")}</label>
            <input id="pay-rate" className="field" value={rate} onChange={(e) => onRateChange(e.target.value)} inputMode="decimal" />
            <p className="mt-1 text-xs text-gray-400">
              {t("fin.financierRate")}: {item.ratePa}%
              {parseFloat(rate) !== item.ratePa && (
                <>
                  {" · "}
                  <button type="button" className="font-medium text-violet-600 hover:underline" onClick={() => onRateChange(String(item.ratePa))}>
                    {t("mi.resetRate")}
                  </button>
                </>
              )}
            </p>
          </div>
          <div>
            <label className="label" htmlFor="pay-interest">{t("mi.interestAmount")}</label>
            <input id="pay-interest" className="field font-semibold" value={interestAmount} onChange={(e) => onAmountChange(e.target.value)} inputMode="decimal" />
            <p className="mt-1 text-xs text-gray-400">{t("fin.interestHintDaily")}</p>
          </div>
        </div>
      )}

      {muddalBlocked && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <div className="font-semibold">{t("mi.muddalBlockedTitle")}</div>
          <div className="mt-0.5">{t("fin.muddalBlockedDays", { n: dueDays })}</div>
          <button type="button" className="mt-2 text-sm font-semibold text-violet-700 hover:underline" onClick={() => onTypeChange("INTEREST")}>
            {t("mi.muddalBlockedAction")} →
          </button>
        </div>
      )}

      <CashSplitFields hardCash={hardCash} eMoney={eMoney} onHardCash={onHardCashChange} onEMoney={onEMoneyChange} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pay-date">{t("mi.date")}</label>
          <input id="pay-date" type="date" className="field" value={date} onChange={(e) => onDateChange(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="pay-note">
            {t("common.note")} <span className="font-normal text-gray-400">({t("common.optional")})</span>
          </label>
          <input id="pay-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
