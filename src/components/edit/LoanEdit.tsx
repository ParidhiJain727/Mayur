"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { TYPES_BY_METAL, jewelleryLabel, type Metal } from "@/lib/jewellery";
import { updateLoan, updateLoanItems } from "@/server/editActions";
import { EditButton, EditModal, Field, toInputDate } from "./EditShell";

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Loan card: date, principal, rate, note â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

interface LoanFields {
  id: string;
  identifier: string;
  customerName: string;
  borrowingDate: string | Date;
  amountLended: number;
  advancesTotal: number;
  interestRate: number | null;
  note: string | null;
}

export function LoanEditButton({ loan }: { loan: LoanFields }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EditButton onClick={() => setOpen(true)} />
      {open && <LoanForm loan={loan} onClose={() => setOpen(false)} />}
    </>
  );
}

function LoanForm({ loan, onClose }: { loan: LoanFields; onClose: () => void }) {
  const { t } = useI18n();
  const [date, setDate] = useState(toInputDate(loan.borrowingDate));
  const [amount, setAmount] = useState(String(loan.amountLended));
  const [rate, setRate] = useState(loan.interestRate === null ? "" : String(loan.interestRate));
  const [note, setNote] = useState(loan.note ?? "");
  return (
    <EditModal
      title={t("edit.loanTitle", { id: loan.identifier.toUpperCase() })}
      subtitle={loan.customerName}
      onClose={onClose}
      onSave={() =>
        updateLoan({
          id: loan.id,
          borrowingDate: date,
          amountLended: parseFloat(amount),
          interestRate: rate.trim() === "" ? null : parseFloat(rate),
          note,
        })
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={t("edit.fLentOn")}>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label={t("edit.fRate")}>
          <input
            className="field"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            inputMode="decimal"
            placeholder="â€”"
          />
        </Field>
      </div>
      <Field
        label={t("edit.fPrincipal")}
        hint={
          loan.advancesTotal > 0
            ? t("edit.principalHint", { amount: formatINR(loan.advancesTotal) })
            : undefined
        }
      >
        <input
          className="field text-lg font-semibold"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          required
        />
      </Field>
      <Field label={t("edit.fNote")}>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </EditModal>
  );
}

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ Items card: pieces and weights â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

interface ItemRow {
  metal: Metal;
  type: string;
  weight: string;
  purity: string;
  quantity: string;
  note: string;
}

interface ItemsProps {
  collateralId: string;
  identifier: string;
  customerName: string;
  goldWeight: number;
  silverWeight: number;
  items: {
    metal: Metal;
    type: string;
    weight: number | null;
    purity: number | null;
    quantity: number;
    note: string | null;
  }[];
}

export function ItemsEditButton(props: ItemsProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EditButton onClick={() => setOpen(true)} />
      {open && <ItemsForm {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

const PURITIES = ["75", "84", "91.6", "99.5"];
const grams = (n: number) => String(Math.round(n * 1000) / 1000);

function ItemsForm({ onClose, ...p }: ItemsProps & { onClose: () => void }) {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState<ItemRow[]>(
    p.items.map((i) => ({
      metal: i.metal,
      type: i.type,
      weight: i.weight === null ? "" : String(i.weight),
      purity: i.purity === null ? "" : String(i.purity),
      quantity: String(i.quantity),
      note: i.note ?? "",
    }))
  );
  const [gold, setGold] = useState(String(p.goldWeight));
  const [silver, setSilver] = useState(String(p.silverWeight));

  /** Keep the totals in step with the pieces, but only when every piece of that metal has a weight. */
  function sync(next: ItemRow[]) {
    for (const [metal, set] of [
      ["GOLD", setGold],
      ["SILVER", setSilver],
    ] as const) {
      const mine = next.filter((r) => r.metal === metal && r.type);
      if (mine.length > 0 && mine.every((r) => r.weight.trim() !== "" && Number.isFinite(parseFloat(r.weight)))) {
        set(grams(mine.reduce((n, r) => n + parseFloat(r.weight), 0)));
      }
    }
  }
  const update = (i: number, patch: Partial<ItemRow>) => {
    const next = rows.map((r, k) => (k === i ? { ...r, ...patch } : r));
    setRows(next);
    sync(next);
  };
  const remove = (i: number) => {
    const next = rows.filter((_, k) => k !== i);
    setRows(next);
    sync(next);
  };
  const add = (metal: Metal) =>
    setRows([...rows, { metal, type: "", weight: "", purity: "", quantity: "1", note: "" }]);

  const toNum = (s: string) => (s.trim() === "" ? null : parseFloat(s));

  return (
    <EditModal
      wide
      title={t("edit.itemsTitle")}
      subtitle={`${p.customerName} Â· ${p.identifier.toUpperCase()}`}
      onClose={onClose}
      onSave={() =>
        updateLoanItems({
          collateralId: p.collateralId,
          goldWeight: parseFloat(gold) || 0,
          silverWeight: parseFloat(silver) || 0,
          items: rows
            .filter((r) => r.type)
            .map((r) => ({
              metal: r.metal,
              type: r.type,
              weight: toNum(r.weight),
              purity: toNum(r.purity),
              quantity: parseInt(r.quantity, 10) || 0,
              note: r.note,
            })),
        })
      }
    >
      <div className="space-y-2">
        {rows.length === 0 && <p className="py-4 text-center text-sm text-gray-400">{t("col.noItems")}</p>}
        {rows.map((r, i) => {
          const known = TYPES_BY_METAL[r.metal].some((x) => x.key === r.type);
          return (
            <div key={i} className="grid grid-cols-12 items-end gap-2 rounded-xl bg-gray-50 p-3 [&>*]:min-w-0">
              <div className="col-span-6 sm:col-span-2">
                <label className="label">{t("edit.fMetal")}</label>
                <select
                  className="field"
                  value={r.metal}
                  onChange={(e) => update(i, { metal: e.target.value as Metal, type: "" })}
                >
                  <option value="GOLD">{t("metal.gold")}</option>
                  <option value="SILVER">{t("metal.silver")}</option>
                </select>
              </div>
              <div className="col-span-6 sm:col-span-4">
                <label className="label">{t("edit.fType")}</label>
                <select className="field" value={r.type} onChange={(e) => update(i, { type: e.target.value })} required>
                  <option value="" />
                  {!known && r.type && <option value={r.type}>{r.type}</option>}
                  {TYPES_BY_METAL[r.metal].map((x) => (
                    <option key={x.key} value={x.key}>
                      {jewelleryLabel(x.key, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className="label">{t("edit.fWeight")}</label>
                <input
                  className="field"
                  value={r.weight}
                  onChange={(e) => update(i, { weight: e.target.value })}
                  inputMode="decimal"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className="label">{t("edit.fPurity")}</label>
                <input
                  className="field"
                  list="purity-presets"
                  value={r.purity}
                  onChange={(e) => update(i, { purity: e.target.value })}
                  inputMode="decimal"
                />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <label className="label">{t("edit.fQty")}</label>
                <input
                  className="field"
                  value={r.quantity}
                  onChange={(e) => update(i, { quantity: e.target.value })}
                  inputMode="numeric"
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => remove(i)}
                  title={t("edit.remove")}
                  aria-label={t("edit.remove")}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600"
                >
                  âœ•
                </button>
              </div>
              <div className="col-span-12">
                <input
                  className="field"
                  value={r.note}
                  onChange={(e) => update(i, { note: e.target.value })}
                  placeholder={t("edit.fNote")}
                />
              </div>
            </div>
          );
        })}
        <datalist id="purity-presets">
          {PURITIES.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={() => add("GOLD")}>
            + {t("edit.addGold")}
          </button>
          <button type="button" className="btn-ghost" onClick={() => add("SILVER")}>
            + {t("edit.addSilver")}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
        <Field label={t("edit.fGold")} hint={t("edit.totalsHint")}>
          <input className="field" value={gold} onChange={(e) => setGold(e.target.value)} inputMode="decimal" />
        </Field>
        <Field label={t("edit.fSilver")}>
          <input className="field" value={silver} onChange={(e) => setSilver(e.target.value)} inputMode="decimal" />
        </Field>
      </div>
    </EditModal>
  );
}
