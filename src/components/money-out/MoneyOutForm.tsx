"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { createLoan, type LoanItemInput } from "@/server/actions";
import { todayInputValue, toDateInputValue } from "@/lib/format";
import { numberToLetters } from "@/lib/identifier";
import { PURITY_PRESETS, TYPES_BY_METAL, type Metal } from "@/lib/jewellery";
import CustomerTypeahead, { type CustomerResult } from "@/components/CustomerTypeahead";
import UshinaModal from "@/components/UshinaModal";
import ProofCaptureFields from "@/components/ProofCaptureFields";
import type { SignaturePadHandle } from "@/components/SignaturePad";
import {
  MoneyOutIcon,
  PlusIcon,
  TrashIcon,
  HandshakeIcon,
} from "@/components/Icons";

interface ItemRow {
  metal: Metal;
  type: string;
  weight: string;
  // Purity preset ("75", "84", "91.6", "99.5"), "other" for a typed value, or "" if unset.
  purity: string;
  purityCustom: string;
}


/** Resolve an item row's purity to a number, or null when not given. NaN = invalid input. */
function rowPurity(r: ItemRow): number | null {
  const raw = r.purity === "other" ? r.purityCustom.trim() : r.purity;
  if (!raw) return null;
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : NaN;
}

/**
 * Money Out — a new loan against gold / silver. With `vyapari`, the same form
 * gives a vyapari (dealer) girvi loan: the customer is marked as a vyapari
 * (shown with a "V" in the customer list) and collateral ids are numbers
 * (1, 2, 3 …) instead of letters.
 */
export default function MoneyOutForm({ vyapari = false }: { vyapari?: boolean }) {
  const firstId = vyapari ? "1" : "a";
  const { t, lang } = useI18n();
  const router = useRouter();

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [anniversaryDate, setAnniversaryDate] = useState("");
  const [identifier, setIdentifier] = useState(firstId);
  const [borrowingDate, setBorrowingDate] = useState(todayInputValue());
  const [amount, setAmount] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [ushinaOpen, setUshinaOpen] = useState(false);
  // Optional KYC: customer's ID proof, photo and signature.
  const [idProof, setIdProof] = useState<string | null>(null);
  const [customerPhoto, setCustomerPhoto] = useState<string | null>(null);
  const padRef = useRef<SignaturePadHandle>(null);

  // Totals are derived automatically from the individual item weights.
  const goldWeight = items
    .filter((r) => r.metal === "GOLD")
    .reduce((s, r) => s + (parseFloat(r.weight) || 0), 0);
  const silverWeight = items
    .filter((r) => r.metal === "SILVER")
    .reduce((s, r) => s + (parseFloat(r.weight) || 0), 0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onSelectCustomer(c: CustomerResult) {
    setCustomerId(c.id);
    setName(c.name);
    setPhone(c.phone ?? "");
    setAddress(c.address ?? "");
    setBirthDate(c.birthDate ? toDateInputValue(c.birthDate) : "");
    setAnniversaryDate(c.anniversaryDate ? toDateInputValue(c.anniversaryDate) : "");
    setIdentifier(vyapari ? String(c.collateralCount + 1) : numberToLetters(c.collateralCount));
  }

  function onNameChange(v: string) {
    setName(v);
    if (customerId) {
      setCustomerId(null);
      setIdentifier(firstId);
    }
  }

  function addItem(metal: Metal) {
    setItems((rows) => [...rows, { metal, type: "", weight: "", purity: "", purityCustom: "" }]);
  }
  function updateItem(index: number, patch: Partial<ItemRow>) {
    setItems((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  function removeItem(index: number) {
    setItems((rows) => rows.filter((_, i) => i !== index));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError(t("mo.errCustomer"));
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt <= 0) return setError(t("mo.errAmount"));

    let rate: number | null = null;
    if (interestRate.trim()) {
      rate = parseFloat(interestRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        return setError(t("mo.errInterestRate"));
      }
    }

    const filled = items.filter((r) => r.type);
    if (filled.some((r) => Number.isNaN(rowPurity(r)))) {
      return setError(t("mo.errPurity"));
    }

    setSubmitting(true);
    const payloadItems: LoanItemInput[] = filled.map((r) => ({
      metal: r.metal,
      type: r.type,
      weight: r.weight ? parseFloat(r.weight) : null,
      purity: rowPurity(r),
      quantity: 1,
    }));

    const res = await createLoan({
      customerId,
      customerName: name.trim(),
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
      birthDate: birthDate || undefined,
      anniversaryDate: anniversaryDate || undefined,
      identifier: identifier.trim() || undefined,
      borrowingDate,
      amountLended: amt,
      interestRate: rate,
      goldWeight,
      silverWeight,
      note: note.trim() || undefined,
      items: payloadItems,
      vyapari,
      proof: {
        idProofPhoto: idProof,
        customerPhoto,
        signature: padRef.current && !padRef.current.isEmpty() ? padRef.current.toDataURL() : null,
      },
    });

    if (res.ok && res.data) {
      router.push(`/collateral/${res.data.collateralId}`);
    } else {
      setSubmitting(false);
      setError(
        res.ok
          ? t("mo.success")
          : res.error === "identifier-taken"
            ? t("mo.errIdTaken", { id: identifier })
            : res.error?.startsWith("mo.") || res.error?.startsWith("common.")
              ? t(res.error)
              : t("mo.errSave")
      );
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title={t(vyapari ? "vg.title" : "mo.title")}
          subtitle={t(vyapari ? "vg.subtitle" : "mo.subtitle")}
          accent={vyapari ? "from-indigo-400 to-indigo-600" : "from-rose-400 to-rose-600"}
        />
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
              href="/money-out"
              className="btn-ghost border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              <MoneyOutIcon width={16} height={16} />
              {t("vg.backToMoneyOut")}
            </Link>
          ) : (
            <Link
              href="/money-out/vyapari"
              className="btn-ghost border border-indigo-300 bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-[11px] font-bold text-indigo-700">
                V
              </span>
              {t("vg.button")}
            </Link>
          )}
        </div>
      </div>

      {ushinaOpen && <UshinaModal onClose={() => setUshinaOpen(false)} />}

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Customer */}
        <section className="card p-5">
          <CustomerTypeahead
            kind={vyapari ? "vyapari" : "normal"}
            label={t("mo.customer")}
            hint={customerId ? undefined : t("mo.customerNew")}
            name={name}
            onNameChange={onNameChange}
            onSelect={onSelectCustomer}
            selectedId={customerId}
            required
            autoFocus
          />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                {t("mo.phone")}{" "}
                <span className="font-normal text-gray-400">({t("common.optional")})</span>
              </label>
              <input
                className="field"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
              />
            </div>
            <div>
              <label className="label">
                {t("mo.address")}{" "}
                <span className="font-normal text-gray-400">({t("common.optional")})</span>
              </label>
              <input
                className="field"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div>
              <label className="label">
                {t("mo.birthDate")}{" "}
                <span className="font-normal text-gray-400">({t("common.optional")})</span>
              </label>
              <input
                type="date"
                className="field"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </div>
            <div>
              <label className="label">
                {t("mo.anniversaryDate")}{" "}
                <span className="font-normal text-gray-400">({t("common.optional")})</span>
              </label>
              <input
                type="date"
                className="field"
                value={anniversaryDate}
                onChange={(e) => setAnniversaryDate(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Loan details */}
        <section className="card p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">{t("mo.amountLended")}</label>
              <input
                className="field text-lg font-semibold"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                required
              />
            </div>
            <div>
              <label className="label">{t("mo.borrowingDate")}</label>
              <input
                type="date"
                className="field"
                value={borrowingDate}
                onChange={(e) => setBorrowingDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">{t("mo.identifier")}</label>
              <input
                className="field font-mono lowercase"
                value={identifier}
                onChange={(e) =>
                  setIdentifier(
                    vyapari ? e.target.value.replace(/[^\d]/g, "") : e.target.value.toLowerCase()
                  )
                }
                inputMode={vyapari ? "numeric" : undefined}
                maxLength={vyapari ? 4 : 3}
              />
              <p className="mt-1 text-xs text-gray-400">
                {t(vyapari ? "vg.identifierHint" : "mo.identifierHint")}
              </p>
            </div>
            <div>
              <label className="label">{t("mo.interestRate")}</label>
              <input
                className="field"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
              <p className="mt-1 text-xs text-gray-400">{t("mo.interestRateHint")}</p>
            </div>
          </div>
          <div className="mt-4">
            <label className="label">
              {t("common.note")}{" "}
              <span className="font-normal text-gray-400">({t("common.optional")})</span>
            </label>
            <input
              className="field"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("mo.notePlaceholder")}
            />
          </div>
        </section>

        {/* Gold collateral */}
        <ItemsSection
          metal="GOLD"
          title={t("mo.goldItems")}
          items={items}
          onAdd={() => addItem("GOLD")}
          onUpdate={updateItem}
          onRemove={removeItem}
          weight={goldWeight}
          weightLabel={t("mo.goldWeight")}
          lang={lang}
          t={t}
        />

        {/* Silver collateral */}
        <ItemsSection
          metal="SILVER"
          title={t("mo.silverItems")}
          items={items}
          onAdd={() => addItem("SILVER")}
          onUpdate={updateItem}
          onRemove={removeItem}
          weight={silverWeight}
          weightLabel={t("mo.silverWeight")}
          lang={lang}
          t={t}
        />

        {/* Customer ID proof, photo & signature (optional) */}
        <section className="card p-5">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
              {t("mo.proofTitle")}{" "}
              <span className="text-sm font-normal text-gray-400">({t("common.optional")})</span>
            </h3>
            <p className="mt-1 text-xs text-gray-500">{t("mo.proofHint")}</p>
          </div>
          <ProofCaptureFields
            idProof={idProof}
            onIdProof={setIdProof}
            photo={customerPhoto}
            onPhoto={setCustomerPhoto}
            padRef={padRef}
            labels={{
              idProof: t("mo.idProof"),
              photo: t("mo.customerPhoto"),
              signature: t("mo.customerSignature"),
              signatureHint: t("mo.customerSignatureHint"),
            }}
          />
        </section>

        {error && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => router.back()}
          >
            {t("common.cancel")}
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            <MoneyOutIcon width={16} height={16} />
            {submitting ? t("mo.creating") : t("mo.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}

function PageHeader({
  title,
  subtitle,
  accent,
}: {
  title: string;
  subtitle: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-4">
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-sm`}
      >
        <MoneyOutIcon />
      </div>
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>
    </div>
  );
}

function ItemsSection({
  metal,
  title,
  items,
  onAdd,
  onUpdate,
  onRemove,
  weight,
  weightLabel,
  lang,
  t,
}: {
  metal: Metal;
  title: string;
  items: ItemRow[];
  onAdd: () => void;
  onUpdate: (index: number, patch: Partial<ItemRow>) => void;
  onRemove: (index: number) => void;
  weight: number;
  weightLabel: string;
  lang: "en" | "hi";
  t: (k: string, v?: Record<string, string | number>) => string;
}) {
  const types = TYPES_BY_METAL[metal];
  const dot = metal === "GOLD" ? "bg-amber-400" : "bg-slate-400";
  // Fine = pure metal in grams: weight x purity% for each item with both filled.
  const fine = items
    .filter((r) => r.metal === metal)
    .reduce((s, r) => {
      const w = parseFloat(r.weight);
      const p = rowPurity(r);
      return Number.isFinite(w) && p !== null && !Number.isNaN(p) ? s + (w * p) / 100 : s;
    }, 0);

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
          {title}
        </h3>
        <button type="button" className="btn-ghost !py-1.5 !px-3 text-xs" onClick={onAdd}>
          <PlusIcon width={14} height={14} />
          {t("mo.addItem")}
        </button>
      </div>

      <div className="space-y-2">
        {items.map((row, index) =>
          row.metal !== metal ? null : (
            <div
              key={index}
              className="grid grid-cols-12 items-center gap-2 rounded-xl bg-gray-50 p-2"
            >
              <select
                className="field col-span-12 !py-2 sm:col-span-5"
                value={row.type}
                onChange={(e) => onUpdate(index, { type: e.target.value })}
              >
                <option value="">{t("mo.selectType")}</option>
                {types.map((tp) => (
                  <option key={tp.key} value={tp.key}>
                    {tp[lang]}
                  </option>
                ))}
              </select>
              <input
                className="field col-span-5 !py-2 sm:col-span-3"
                value={row.weight}
                onChange={(e) => onUpdate(index, { weight: e.target.value })}
                inputMode="decimal"
                placeholder={t("mo.itemWeight")}
              />
              {row.purity === "other" ? (
                <div className="relative col-span-6 sm:col-span-3">
                  <input
                    className="field !py-2 pr-8"
                    value={row.purityCustom}
                    onChange={(e) => onUpdate(index, { purityCustom: e.target.value })}
                    inputMode="decimal"
                    placeholder={t("mo.purityCustom")}
                    aria-label={t("mo.purity")}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-2 flex items-center text-gray-400 hover:text-gray-700"
                    onClick={() => onUpdate(index, { purity: "", purityCustom: "" })}
                    aria-label={t("mo.purityBack")}
                    title={t("mo.purityBack")}
                  >
                    ×
                  </button>
                </div>
              ) : (
                <select
                  className="field col-span-6 !py-2 sm:col-span-3"
                  value={row.purity}
                  onChange={(e) => onUpdate(index, { purity: e.target.value })}
                  aria-label={t("mo.purity")}
                >
                  <option value="">{t("mo.purity")}</option>
                  {PURITY_PRESETS.map((p) => (
                    <option key={p} value={p}>
                      {p}%
                    </option>
                  ))}
                  <option value="other">{t("mo.purityOther")}</option>
                </select>
              )}
              <button
                type="button"
                className="col-span-1 flex justify-center text-gray-400 hover:text-red-500"
                onClick={() => onRemove(index)}
                aria-label={t("common.remove")}
              >
                <TrashIcon width={16} height={16} />
              </button>
            </div>
          )
        )}
        {items.filter((r) => r.metal === metal).length === 0 && (
          <p className="py-2 text-center text-sm text-gray-400">{t("mo.noItems")}</p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{weightLabel}</label>
          <input
            className="field bg-gray-50 font-semibold"
            value={weight ? weight.toFixed(3) : ""}
            readOnly
            placeholder="0.000"
          />
        </div>
        <div>
          <label className="label">{t("mo.fine")}</label>
          <input
            className="field bg-amber-50/60 font-semibold"
            value={fine ? fine.toFixed(3) : ""}
            readOnly
            placeholder="0.000"
          />
          <p className="mt-1 text-xs text-gray-400">{t("mo.fineHint")}</p>
        </div>
      </div>
    </section>
  );
}
