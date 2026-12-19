"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { updateCustomer } from "@/server/editActions";
import { EditButton, EditModal, Field, toInputDate } from "./EditShell";

export default function CustomerEdit({
  customer,
}: {
  customer: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    birthDate: string | Date | null;
    anniversaryDate: string | Date | null;
  };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EditButton onClick={() => setOpen(true)} />
      {open && <Form customer={customer} onClose={() => setOpen(false)} />}
    </>
  );
}

function Form({
  customer,
  onClose,
}: {
  customer: Parameters<typeof CustomerEdit>[0]["customer"];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [address, setAddress] = useState(customer.address ?? "");
  const [birth, setBirth] = useState(toInputDate(customer.birthDate));
  const [anniv, setAnniv] = useState(toInputDate(customer.anniversaryDate));
  return (
    <EditModal
      title={t("edit.customerTitle")}
      subtitle={customer.name}
      onClose={onClose}
      onSave={() =>
        updateCustomer({
          id: customer.id,
          name,
          phone,
          address,
          birthDate: birth,
          anniversaryDate: anniv,
        })
      }
    >
      <Field label={t("edit.fName")}>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={t("edit.fPhone")}>
          <input className="field" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
        </Field>
        <Field label={t("edit.fAddress")}>
          <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label={t("edit.fBirth")}>
          <input type="date" className="field" value={birth} onChange={(e) => setBirth(e.target.value)} />
        </Field>
        <Field label={t("edit.fAnniv")}>
          <input type="date" className="field" value={anniv} onChange={(e) => setAnniv(e.target.value)} />
        </Field>
      </div>
    </EditModal>
  );
}
