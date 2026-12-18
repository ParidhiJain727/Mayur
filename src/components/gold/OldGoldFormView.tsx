"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR, formatWeight, todayInputValue } from "@/lib/format";
import { GOLD_INVENTORY_CATEGORIES, categoryLabel } from "@/lib/inventory";
import { saveOldGoldPurchase } from "@/server/inventoryActions";
import { CoinsIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import ProofCaptureFields from "@/components/ProofCaptureFields";
import PurityPicker from "./PurityPicker";
import { useOldGoldForm } from "./OldGold";
import { errorText } from "./shared";

interface Line {
  key: number;
  ornament: string; // category key, "other", or "" (not picked)
  other: string;
  huid: string;
  weight: string;
  purity: string;
  amount: string;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
let nextKey = 1;
const blankLine = (): Line => ({ key: nextKey++, ornament: "", other: "", huid: "", weight: "", purity: "", amount: "" });

/** Fine weight of a line: weight × purity / 100, or null until both are given. */
function lineFine(l: Line): number | null {
  const w = parseFloat(l.weight);
  const p = parseFloat(l.purity);
  if (!Number.isFinite(w) || !Number.isFinite(p) || w <= 0 || p <= 0) return null;
  return r3((w * p) / 100);
}

/**
 * Old gold ("bhangar") bought from a person: seller and date, one line per
 * ornament (weight, purity, fine weight worked out automatically, amount paid),
 * and the seller's ID proof, photo and signature.
 */
export default function OldGoldFormView({ suggestedSrNo }: { suggestedSrNo: number }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const proof = useOldGoldForm(true);
  const [srNo, setSrNo] = useState(String(suggestedSrNo));
  const [sellerName, setSellerName] = useState("");
  const [date, setDate] = useState(todayInputValue());
  const [lines, setLines] = useState<Line[]>([blankLine()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const totalWeight = r3(lines.reduce((n, l) => n + (parseFloat(l.weight) || 0), 0));
  const totalFine = r3(lines.reduce((n, l) => n + (lineFine(l) ?? 0), 0));
  const totalAmount = lines.reduce((n, l) => n + (parseFloat(l.amount) || 0), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const filled = lines.filter((l) => l.ornament || l.weight || l.amount);
    if (filled.length === 0) return setError(t("og.errNoLines"));
    for (const l of filled) {
      if (!l.ornament || (l.ornament === "other" && !l.other.trim())) return setError(t("og.errOrnament"));
      if (!(parseFloat(l.weight) > 0)) return setError(t("og.errWeight"));
    }
    const p = proof.collect();
    if (!p) return setError(t("inv.errOldGoldIdProof"));
    if ("error" in p) return setError(t(p.error));

    setBusy(true);
    const res = await saveOldGoldPurchase({
      srNo: srNo.trim() || null,
      date,
      sellerName,
      lines: filled.map((l) => ({
        ornament: l.ornament,
        ornamentOther: l.ornament === "other" ? l.other : null,
        huid: l.huid.trim() || null,
        weight: l.weight,
        purity: l.purity.trim() || null,
        amount: l.amount.trim() || null,
      })),
      proof: p,
    });
    if (res.ok) {
      router.push("/gold/bhangar");
      router.refresh();
    } else {
      setBusy(false);
      setError(errorText(t, res.error));
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white">
          <CoinsIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("og.title")}</h1>
          <p className="text-sm text-gray-500">{t("og.subtitle")}</p>
        </div>
      </div>

      {/* Seller */}
      <section className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-[8rem_1fr_1fr]">
        <div>
          <label className="label" htmlFor="og-sr">{t("og.srNo")}</label>
          <input
            id="og-sr"
            className="field"
            inputMode="numeric"
            value={srNo}
            onChange={(e) => setSrNo(e.target.value.replace(/[^\d]/g, ""))}
          />
        </div>
        <div>
          <label className="label" htmlFor="og-seller">{t("og.sellerName")}</label>
          <input
            id="og-seller"
            className="field"
            value={sellerName}
            onChange={(e) => setSellerName(e.target.value)}
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="og-date">{t("og.date")}</label>
          <input
            id="og-date"
            type="date"
            className="field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
      </section>

      {/* Ornaments */}
      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            {t("og.ornaments")}
          </h2>
          <button
            type="button"
            className="btn-ghost !px-3 !py-1.5 text-xs"
            onClick={() => setLines((ls) => [...ls, blankLine()])}
          >
            <PlusIcon width={14} height={14} />
            {t("og.addOrnament")}
          </button>
        </div>

        <div className="hidden gap-2 px-1 pb-1.5 text-xs font-semibold text-gray-500 lg:grid lg:grid-cols-[1.7fr_1.3fr_1fr_1.25fr_1fr_1.1fr_auto]">
          <span>{t("og.ornament")}</span>
          <span>{t("og.huid")}</span>
          <span>{t("og.weight")}</span>
          <span>{t("mo.purity")}</span>
          <span>{t("og.fine")}</span>
          <span>{t("og.amount")}</span>
          <span className="w-8" />
        </div>

        <div className="space-y-3 lg:space-y-2">
          {lines.map((l, idx) => {
            const fine = lineFine(l);
            return (
              <div
                key={l.key}
                data-line={idx}
                className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] p-3 lg:items-center lg:border-0 lg:p-0 lg:grid-cols-[1.7fr_1.3fr_1fr_1.25fr_1fr_1.1fr_auto]"
              >
                <div className="col-span-2 lg:col-span-1">
                  {l.ornament === "other" ? (
                    <div className="relative">
                      <input
                        className="field pr-8"
                        value={l.other}
                        onChange={(e) => update(l.key, { other: e.target.value })}
                        placeholder={t("og.otherPlaceholder")}
                        aria-label={t("og.ornament")}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-2 flex items-center text-gray-400 hover:text-gray-700"
                        onClick={() => update(l.key, { ornament: "", other: "" })}
                        aria-label={t("mo.purityBack")}
                        title={t("mo.purityBack")}
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <select
                      className="field"
                      value={l.ornament}
                      onChange={(e) => update(l.key, { ornament: e.target.value })}
                      aria-label={t("og.ornament")}
                    >
                      <option value="">{t("og.pickOrnament")}</option>
                      {GOLD_INVENTORY_CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>
                          {categoryLabel(c, lang)}
                        </option>
                      ))}
                      <option value="other">{t("og.other")}</option>
                    </select>
                  )}
                </div>
                <div className="col-span-2 lg:col-span-1">
                  <span className="mb-1 block text-xs font-semibold text-gray-500 lg:hidden">{t("og.huid")}</span>
                  <input
                    className="field font-mono tracking-wide"
                    maxLength={16}
                    value={l.huid}
                    onChange={(e) => update(l.key, { huid: e.target.value.toUpperCase() })}
                    aria-label={t("og.huid")}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-gray-500 lg:hidden">{t("og.weight")}</span>
                  <input
                    className="field"
                    inputMode="decimal"
                    placeholder="0.000"
                    value={l.weight}
                    onChange={(e) => update(l.key, { weight: e.target.value })}
                    aria-label={t("og.weight")}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-gray-500 lg:hidden">{t("mo.purity")}</span>
                  <PurityPicker value={l.purity} onChange={(v) => update(l.key, { purity: v })} />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-gray-500 lg:hidden">{t("og.fine")}</span>
                  <input
                    className="field bg-gray-50 font-semibold text-amber-700"
                    value={fine === null ? "" : String(fine)}
                    placeholder={t("og.fineAuto")}
                    readOnly
                    tabIndex={-1}
                    aria-label={t("og.fine")}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-gray-500 lg:hidden">{t("og.amount")}</span>
                  <input
                    className="field"
                    inputMode="decimal"
                    placeholder="₹ 0"
                    value={l.amount}
                    onChange={(e) => update(l.key, { amount: e.target.value })}
                    aria-label={t("og.amount")}
                  />
                </div>
                <div className="col-span-2 flex w-auto justify-end lg:col-span-1 lg:w-8 lg:justify-center">
                  <button
                    type="button"
                    className="p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-30"
                    onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    disabled={lines.length === 1}
                    aria-label={t("common.remove")}
                    title={t("common.remove")}
                  >
                    <TrashIcon width={16} height={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-[var(--border)] pt-3 text-sm">
          <span>
            {t("og.totalWeight")}: <b>{formatWeight(totalWeight)}</b>
          </span>
          <span>
            {t("og.totalFine")}: <b className="text-amber-700">{formatWeight(totalFine)}</b>
          </span>
          <span>
            {t("og.totalAmount")}: <b>{formatINR(totalAmount)}</b>
          </span>
        </div>
      </section>

      {/* Seller's proofs (required) */}
      <section className="card p-5">
        <div className="mb-4">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
            {t("og.proofTitle")}
          </h2>
          <p className="mt-1 text-xs text-gray-500">{t("inv.oldGoldHint")}</p>
        </div>
        <ProofCaptureFields
          idProof={proof.idProof}
          onIdProof={proof.setIdProof}
          photo={proof.sellerPhoto}
          onPhoto={proof.setSellerPhoto}
          padRef={proof.padRef}
          onSignatureChange={proof.setSigEmpty}
          labels={{
            idProof: t("inv.sellerIdProof"),
            photo: t("inv.sellerPhoto"),
            signature: t("inv.sellerSignature"),
            signatureHint: t("inv.sellerSignatureHint"),
          }}
        />
      </section>

      {error && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => router.back()} disabled={busy}>
          {t("common.cancel")}
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          <CoinsIcon width={16} height={16} />
          {busy ? t("inv.saving") : t("og.save")}
        </button>
      </div>
    </form>
  );
}
