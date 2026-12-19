"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { updateTransaction } from "@/server/editActions";
import { EditButton, EditModal, Field, toInputDate } from "./EditShell";

export interface EditableTxn {
  id: string;
  type: "INTEREST" | "MUDDAL" | "TOPUP";
  amount: number;
  eMoney: number;
  date: string | Date;
  note: string | null;
  months: number | null;
  periods: number | null;
  periodsPerMonth: number | null;
  interestRate: number | null;
}

/** A small pencil on one payment / extra-advance row. */
export function TxnEditButton({ tx, label }: { tx: EditableTxn; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EditButton inline onClick={() => setOpen(true)} />
      {open && <TxnForm tx={tx} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

function TxnForm({ tx, label, onClose }: { tx: EditableTxn; label: string; onClose: () => void }) {
  const { t } = useI18n();
  const isTopup = tx.type === "TOPUP";
  const isInterest = tx.type === "INTEREST";
  const vyapari = tx.periodsPerMonth !== null;
  const [cash, setCash] = useState(String(Math.round((tx.amount - tx.eMoney) * 100) / 100));
  const [emoney, setEmoney] = useState(tx.eMoney ? String(tx.eMoney) : "");
  const [date, setDate] = useState(toInputDate(tx.date));
  const [note, setNote] = useState(tx.note ?? "");
  const [months, setMonths] = useState(tx.months === null ? "" : String(tx.months));
  const [periods, setPeriods] = useState(tx.periods === null ? "" : String(tx.periods));
  const [rate, setRate] = useState(tx.interestRate === null ? "" : String(tx.interestRate));

  const total = (parseFloat(cash) || 0) + (parseFloat(emoney) || 0);
  return (
    <EditModal
      title={t("edit.paymentTitle")}
      subtitle={`${label} · ${formatINR(tx.amount)}`}
      onClose={onClose}
      onSave={() =>
        updateTransaction({
          id: tx.id,
          hardCash: parseFloat(cash) || 0,
          eMoney: isTopup ? 0 : parseFloat(emoney) || 0,
          date,
          note,
          months: months.trim() === "" ? null : parseInt(months, 10),
          periods: periods.trim() === "" ? null : parseInt(periods, 10),
          interestRate: rate.trim() === "" ? null : parseFloat(rate),
        })
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={isTopup ? t("edit.fAmount") : t("edit.fCash")}>
          <input
            className="field text-lg font-semibold"
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            inputMode="decimal"
            required
            autoFocus
          />
        </Field>
        {!isTopup && (
          <Field label={t("edit.fEmoney")}>
            <input
              className="field"
              value={emoney}
              onChange={(e) => setEmoney(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
          </Field>
        )}
        <Field label={t("edit.fDate")}>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        {isInterest && (
          <Field label={t("edit.fRate")}>
            <input
              className="field"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              inputMode="decimal"
              placeholder="—"
            />
          </Field>
        )}
        {isInterest && !vyapari && (
          <Field label={t("edit.fMonths")}>
            <input
              className="field"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              inputMode="numeric"
              placeholder="—"
            />
          </Field>
        )}
        {isInterest && vyapari && (
          <Field label={t("edit.fPeriods")}>
            <input
              className="field"
              value={periods}
              onChange={(e) => setPeriods(e.target.value)}
              inputMode="numeric"
              required
            />
          </Field>
        )}
      </div>
      <Field label={t("edit.fNote")}>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {!isTopup && (
        <p className="rounded-xl bg-gray-50 px-4 py-2.5 text-sm text-gray-600">
          {t("edit.total")}: <span className="font-bold">{formatINR(total)}</span>
        </p>
      )}
      {isTopup && <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{t("edit.topupHint")}</p>}
    </EditModal>
  );
}
