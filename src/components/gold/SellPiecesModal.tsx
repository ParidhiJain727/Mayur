"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatDateIN, formatWeight, todayInputValue } from "@/lib/format";
import { categoryLabel, itemStock, saleWeight, type InventoryCategory } from "@/lib/inventory";
import type { InventoryItemRow } from "@/server/inventoryQueries";
import { recordPieceSale, deletePieceSale } from "@/server/inventoryActions";
import { TrashIcon } from "@/components/Icons";
import { InventoryModal, errorText } from "./shared";

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Sell some pieces of a set (e.g. 1 bangle of a pair). Asks how many pieces
 * are sold, which ones (by HUID), the weight going out and who bought them;
 * lists earlier sales with an undo.
 */
export default function SellPiecesModal({
  category,
  row,
  onClose,
}: {
  category: InventoryCategory;
  row: InventoryItemRow;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  const stock = itemStock({ ...row, sales: row.sales });
  const prefix = row.srNo !== null ? String(row.srNo) : "#";
  const soldIdx = useMemo(() => new Set(row.sales.flatMap((s) => s.pieceIndexes)), [row.sales]);
  const available = useMemo(
    () => Array.from({ length: stock.qty }, (_, i) => i).filter((i) => !soldIdx.has(i)),
    [stock.qty, soldIdx]
  );

  const [date, setDate] = useState(todayInputValue());
  const [picked, setPicked] = useState<number[]>(available.slice(0, 1));
  const [weight, setWeight] = useState<string | null>(null); // null = use the suggestion
  const [party, setParty] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = picked.length;
  // Selling everything that's left takes all the remaining grams; otherwise an
  // even share of the set weight (never more than what's left).
  // When every picked piece has its own weight, suggest exactly their sum.
  const pickedWeights = picked.map((i) => row.pieceWeights[i]);
  const allKnown = count > 0 && pickedWeights.every((w) => w !== null && w !== undefined);
  const suggested = allKnown
    ? String(r3(pickedWeights.reduce<number>((n, w) => n + (w ?? 0), 0)))
    : row.weight === null || count === 0
      ? ""
      : String(
          count >= stock.remainingPieces
            ? stock.remainingWeight
            : r3(Math.min((row.weight * count) / stock.qty, stock.remainingWeight))
        );
  const weightValue = weight ?? suggested;

  function setCount(n: number) {
    const k = Math.max(0, Math.min(n, available.length));
    // Keep the pieces already ticked, then fill up in order.
    const keep = picked.filter((i) => available.includes(i)).slice(0, k);
    const rest = available.filter((i) => !keep.includes(i)).slice(0, k - keep.length);
    setPicked([...keep, ...rest].sort((a, b) => a - b));
    setWeight(null); // re-suggest the weight for the new count
  }

  function toggle(i: number) {
    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i].sort((a, b) => a - b)));
    setWeight(null);
  }

  async function submit() {
    if (available.length === 0) return onClose();
    setError(null);
    if (count === 0) return setError(t("inv.errPickPieces"));
    if (!date) return setError(t("inv.errSaleDate"));
    setBusy(true);
    const res = await recordPieceSale({
      itemId: row.id,
      date,
      pieceIndexes: picked,
      weight: weightValue.trim() || null,
      partyName: party,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(errorText(t, res.error));
    }
  }

  async function undo(saleId: string) {
    if (!window.confirm(t("inv.sellConfirmUndo"))) return;
    setBusy(true);
    const res = await deletePieceSale(saleId);
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(errorText(t, res.error));
    }
  }

  const pieceLabel = (i: number) => {
    const h = row.huids[i];
    return (
      <>
        <span className="font-semibold text-gray-700">{prefix}.{i + 1}</span>{" "}
        {h ? (
          <span className="font-mono text-sm tracking-wide">{h}</span>
        ) : (
          <span className="text-xs text-gray-400">{t("inv.noHuid")}</span>
        )}
        {row.pieceWeights[i] !== null && row.pieceWeights[i] !== undefined && (
          <span className="ml-1 text-xs text-gray-500">· {formatWeight(row.pieceWeights[i]!)}</span>
        )}
      </>
    );
  };

  return (
    <InventoryModal
      title={`${t("inv.sellTitle")} · ${categoryLabel(category, lang)} ${prefix}`}
      subtitle={`${row.item ? row.item + " · " : ""}${t("inv.soldOf", { sold: stock.soldPieces, qty: stock.qty })}`}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={t("inv.sellRecord")}
      hideSubmit={available.length === 0}
    >
      {row.sales.length > 0 && (
        <div>
          <p className="label">{t("inv.sellHistory")}</p>
          <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {row.sales.map((s) => (
              <li key={s.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {formatDateIN(s.date)} · {t("inv.pcs", { count: s.pieces })} ·{" "}
                    <span className="text-red-600">
                      {formatWeight(saleWeight(s, row))}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-gray-500">
                    {s.pieceIndexes.map((i) => `${prefix}.${i + 1} ${row.huids[i] || "—"}`).join(", ")}
                    {s.partyName && ` · ${s.partyName}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => undo(s.id)}
                  disabled={busy}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                  title={t("inv.sellUndo")}
                  aria-label={t("inv.sellUndo")}
                >
                  <TrashIcon width={15} height={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {available.length === 0 ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {t("inv.sellAllSold")}
        </div>
      ) : (
        <>
          <div>
            <label className="label" htmlFor="sell-date">{t("inv.saleDate")}</label>
            <input
              id="sell-date"
              type="date"
              className="field"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="sell-count">{t("inv.sellHowMany")}</label>
            <div className="flex items-center gap-3">
              <input
                id="sell-count"
                className="field w-24 text-center text-lg font-semibold"
                inputMode="numeric"
                value={count === 0 ? "" : String(count)}
                onChange={(e) => setCount(parseInt(e.target.value.replace(/[^\d]/g, ""), 10) || 0)}
                autoFocus
              />
              <span className="text-sm text-gray-500">
                {t("inv.sellOfLeft", { count: available.length })}
              </span>
            </div>
          </div>

          {/* Only a set's pieces are told apart (HUID / weight); a lot of plain
              pieces (e.g. coins) just sells the next N in order. */}
          {category.isSet && (
          <div>
            <p className="label">{t("inv.sellWhich")}</p>
            <div className="space-y-1.5 rounded-xl border border-amber-100 bg-amber-50/50 p-3">
              {Array.from({ length: stock.qty }, (_, i) => i).map((i) => {
                const sold = soldIdx.has(i);
                return (
                  <label
                    key={i}
                    className={`flex items-center gap-3 rounded-lg px-2 py-1 ${
                      sold ? "opacity-50" : "cursor-pointer hover:bg-white"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-blue-600"
                      checked={sold || picked.includes(i)}
                      disabled={sold}
                      onChange={() => toggle(i)}
                    />
                    <span className="flex-1">{pieceLabel(i)}</span>
                    {sold && <span className="chip bg-gray-100 text-gray-500">{t("inv.sold")}</span>}
                  </label>
                );
              })}
            </div>
          </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sell-weight">{t("inv.sellWeight")}</label>
              <input
                id="sell-weight"
                className="field"
                inputMode="decimal"
                placeholder="0.000"
                value={weightValue}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="sell-party">{t("inv.sellParty")}</label>
              <input
                id="sell-party"
                className="field"
                value={party}
                onChange={(e) => setParty(e.target.value)}
              />
            </div>
          </div>
        </>
      )}
    </InventoryModal>
  );
}
