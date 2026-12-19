"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { updateFinancierItem } from "@/server/editActions";
import { EditButton, EditModal, Field, toInputDate } from "./EditShell";

export interface EditableFinancierItem {
  id: string; // mapping id
  srNo: number;
  financierName: string;
  customerName: string;
  identifier: string;
  date: string;
  ratePa: number;
  principal: number;
}

/** A small pencil on one financier item (Sr No.) row. */
export function FinancierEditButton({ item }: { item: EditableFinancierItem }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EditButton inline onClick={() => setOpen(true)} />
      {open && <Form item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function Form({ item, onClose }: { item: EditableFinancierItem; onClose: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(item.financierName);
  const [date, setDate] = useState(toInputDate(item.date));
  const [rate, setRate] = useState(String(item.ratePa));
  const [principal, setPrincipal] = useState(String(item.principal));
  return (
    <EditModal
      title={t("edit.financierTitle")}
      subtitle={`${item.financierName} · Sr ${item.srNo} · ${item.customerName} ${item.identifier.toUpperCase()}`}
      onClose={onClose}
      onSave={() =>
        updateFinancierItem({
          mappingId: item.id,
          financierName: name,
          date,
          interestRate: parseFloat(rate),
          principal: parseFloat(principal),
        })
      }
    >
      <p className="rounded-xl bg-orange-50 px-4 py-2.5 text-sm text-orange-800">{t("edit.ticketWide")}</p>
      <Field label={t("edit.fFinName")}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={t("edit.fFinDate")}>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label={t("edit.fFinRate")}>
          <input className="field" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" required />
        </Field>
      </div>
      <Field label={t("edit.fFinPrincipal")}>
        <input
          className="field text-lg font-semibold"
          value={principal}
          onChange={(e) => setPrincipal(e.target.value)}
          inputMode="decimal"
          required
        />
      </Field>
    </EditModal>
  );
}
