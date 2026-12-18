"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatDateIN, formatWeight, toDateInputValue } from "@/lib/format";
import {
  categoryLabel,
  itemStock,
  saleWeight,
  sellsByPiece,
  type InventoryCategory,
} from "@/lib/inventory";
import type { InventoryItemRow } from "@/server/inventoryQueries";
import { saveInventoryItem, deleteInventoryItem } from "@/server/inventoryActions";
import { DateText } from "@/components/DateText";
import { PencilIcon } from "@/components/Icons";
import HuidTooltip from "./HuidTooltip";
import { InlineInput, InlineList, InlinePurity } from "./InlineEdit";
import PurityPicker from "./PurityPicker";
import SellPiecesModal from "./SellPiecesModal";
import { OldGoldBadge, OldGoldProofView, ProofThumbs } from "./OldGold";
import { CategoryHeader, EmptyState, InventoryModal, errorText } from "./shared";

type Editing = { mode: "add" } | { mode: "edit"; row: InventoryItemRow } | null;

/** Cells that can be edited in place (everything except Sr No.). */
type Field =
  | "huids"
  | "item"
  | "purity"
  | "quantity"
  | "weight"
  | "pieceWeights"
  | "purchaseDate"
  | "saleDate"
  | "partyName";

/** yyyy-mm-dd from a date input → ISO at local noon (how dates are stored). */
const isoFromInput = (v: string) => (v ? new Date(`${v}T12:00:00`).toISOString() : null);
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const dateValue = (iso: string | null) => (iso ? toDateInputValue(iso) : "");
const numValue = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

/** An ornament category: one row per purchase (a set keeps one sr no.). */
export default function ItemTableView({
  category,
  items,
}: {
  category: InventoryCategory;
  items: InventoryItemRow[];
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [selling, setSelling] = useState<InventoryItemRow | null>(null);
  const [cell, setCell] = useState<{ id: string; field: Field } | null>(null);
  // Local copy so an in-place edit shows immediately, before the refresh lands.
  const [rows, setRows] = useState(items);
  useEffect(() => setRows(items), [items]);

  const isSet = !!category.isSet;
  const pieceName = categoryLabel(category, lang);

  const stocks = rows.map((r) => itemStock(r));
  const soldPieces = stocks.reduce((n, st) => n + st.soldPieces, 0);
  const stockPieces = stocks.reduce((n, st) => n + st.remainingPieces, 0);
  const stockWeight = stocks.reduce((n, st) => n + st.remainingWeight, 0);
  const nextSrNo = rows.reduce((m, i) => Math.max(m, i.srNo ?? 0), 0) + 1;

  const stats =
    rows.length > 0 ? (
      <span className="flex flex-wrap gap-x-3">
        <span>{t("inv.piecesInStock", { count: stockPieces })}</span>
        {stockWeight > 0 && (
          <span className="font-semibold text-amber-600">{formatWeight(stockWeight)}</span>
        )}
        {soldPieces > 0 && <span>{t("inv.soldPieces", { count: soldPieces })}</span>}
      </span>
    ) : null;

  /** "Bangle 1: HUID1 · 10.5 g" lines for a set's tooltip. */
  const pieceLines = (row: InventoryItemRow) => {
    const n = Math.max(row.quantity ?? 1, row.huids.length, 1);
    const soldOn = new Map<number, string>();
    for (const sale of row.sales) for (const i of sale.pieceIndexes) soldOn.set(i, sale.date);
    return Array.from({ length: n }, (_, i) => {
      const w = row.pieceWeights[i];
      const notes = [
        w !== null && w !== undefined ? formatWeight(w) : null,
        soldOn.has(i) ? t("inv.soldOn", { date: formatDateIN(soldOn.get(i)) }) : null,
      ].filter(Boolean);
      return {
        label: `${pieceName} ${i + 1}`,
        huid: row.huids[i] ?? "",
        note: notes.length ? notes.join(" · ") : undefined,
      };
    });
  };

  /** Save one field of a row; resolves to an error message or null. */
  async function saveField(row: InventoryItemRow, field: Field, value: string | string[]) {
    const input = {
      id: row.id,
      category: category.key,
      srNo: row.srNo,
      item: row.item,
      huids: row.huids,
      quantity: row.quantity,
      purity: row.purity,
      weight: row.weight,
      pieceWeights: row.pieceWeights,
      purchaseDate: dateValue(row.purchaseDate) || null,
      saleDate: dateValue(row.saleDate) || null,
      partyName: row.partyName,
      [field]: Array.isArray(value) ? value : value.trim() || null,
    };
    const res = await saveInventoryItem(input);
    if (!res.ok) return errorText(t, res.error);

    const patch: Partial<InventoryItemRow> = {};
    if (field === "huids") {
      const h = (value as string[]).map((x) => x.trim().toUpperCase());
      patch.huids = h.some(Boolean) ? h : [];
    } else if (field === "pieceWeights") {
      const pw = (value as string[]).map((x) => (x.trim() === "" ? null : Number(x)));
      if (pw.some((x) => x !== null)) {
        patch.pieceWeights = pw;
        patch.weight = r3(pw.reduce<number>((n, x) => n + (x ?? 0), 0));
      } else {
        patch.pieceWeights = []; // cleared: the row's total weight is kept as it was
      }
    } else if (field === "item" || field === "partyName") {
      patch[field] = (value as string).trim() || null;
    } else if (field === "weight" || field === "quantity" || field === "purity") {
      const v = (value as string).trim();
      patch[field] = v === "" ? null : Number(v);
    } else {
      patch[field] = isoFromInput(value as string);
    }
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
    // Close only if the user hasn't already moved on to another cell.
    setCell((c) => (c && c.id === row.id && c.field === field ? null : c));
    router.refresh();
    return null;
  }

  const isEditing = (row: InventoryItemRow, field: Field) =>
    cell?.id === row.id && cell.field === field;

  /** Props for an editable <td>: click to edit, hover highlight. */
  const editable = (row: InventoryItemRow, field: Field, extra = "") => ({
    onClick: () => setCell({ id: row.id, field }),
    title: isEditing(row, field) ? undefined : t("inv.clickToEdit"),
    className: `px-4 align-middle ${
      isEditing(row, field) ? "py-2" : "cursor-text py-3 hover:bg-amber-50/70"
    } ${extra}`,
  });

  const dash = <span className="text-gray-300">—</span>;

  return (
    <div className="space-y-5">
      <CategoryHeader category={category} stats={stats} onAdd={() => setEditing({ mode: "add" })} />

      {rows.length === 0 ? (
        <EmptyState category={category} onAdd={() => setEditing({ mode: "add" })} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="whitespace-nowrap bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">{t("inv.huid")}</th>
                  <th className="px-4 py-3">{t("inv.srNo")}</th>
                  <th className="px-4 py-3">{t("inv.item")}</th>
                  <th className="px-4 py-3 text-right">{t("mo.purity")}</th>
                  <th className="px-4 py-3 text-right">{t("inv.quantity")}</th>
                  <th className="px-4 py-3 text-right">{t("inv.weight")}</th>
                  <th className="px-4 py-3">{t("inv.purchaseDate")}</th>
                  <th className="px-4 py-3">{t("inv.saleDate")}</th>
                  <th className="px-4 py-3">{t("inv.partyName")}</th>
                  <th className="w-12 px-2 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {rows.map((row) => {
                  const pieces = isSet ? Math.max(row.quantity ?? 1, 1) : 1;
                  const multi = isSet && (pieces > 1 || row.huids.length > 1);
                  const lines = multi ? pieceLines(row) : [];
                  const filled = row.huids.filter(Boolean).length;
                  const prefix = row.srNo !== null ? String(row.srNo) : "#";
                  const cancel = () => setCell(null);
                  return (
                    <tr key={row.id}>
                      {/* HUID */}
                      <td {...editable(row, "huids", "whitespace-nowrap font-mono text-xs font-semibold tracking-wide")}>
                        {isEditing(row, "huids") ? (
                          pieces > 1 ? (
                            <InlineList
                              initial={row.huids}
                              count={pieces}
                              prefix={prefix}
                              onSave={(v) => saveField(row, "huids", v)}
                              onCancel={cancel}
                            />
                          ) : (
                            <InlineInput
                              initial={row.huids[0] ?? ""}
                              mono
                              upper
                              onSave={(v) => saveField(row, "huids", [v])}
                              onCancel={cancel}
                            />
                          )
                        ) : multi ? (
                          <HuidTooltip lines={lines}>{t("inv.huidCount", { count: filled })}</HuidTooltip>
                        ) : (
                          row.huids[0] || dash
                        )}
                      </td>

                      {/* Sr No. — not editable in place */}
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">
                        {row.srNo ?? "—"}
                        {row.oldGold && (
                          <span className="ml-2 align-middle">
                            <OldGoldBadge onClick={() => setEditing({ mode: "edit", row })} />
                          </span>
                        )}
                      </td>

                      {/* Item */}
                      <td {...editable(row, "item")}>
                        {isEditing(row, "item") ? (
                          <InlineInput
                            initial={row.item ?? ""}
                            onSave={(v) => saveField(row, "item", v)}
                            onCancel={cancel}
                          />
                        ) : multi ? (
                          <HuidTooltip lines={lines}>{row.item || pieceName}</HuidTooltip>
                        ) : (
                          row.item || dash
                        )}
                      </td>

                      {/* Purity */}
                      <td {...editable(row, "purity", "whitespace-nowrap text-right font-semibold")}>
                        {isEditing(row, "purity") ? (
                          <InlinePurity
                            initial={numValue(row.purity)}
                            onSave={(v) => saveField(row, "purity", v)}
                            onCancel={cancel}
                          />
                        ) : row.purity !== null ? (
                          `${row.purity}%`
                        ) : (
                          dash
                        )}
                      </td>

                      {/* Quantity */}
                      <td {...editable(row, "quantity", "text-right font-semibold")}>
                        {isEditing(row, "quantity") ? (
                          <InlineInput
                            initial={numValue(row.quantity)}
                            inputMode="numeric"
                            alignRight
                            onSave={(v) => saveField(row, "quantity", v)}
                            onCancel={cancel}
                          />
                        ) : multi ? (
                          <HuidTooltip lines={lines}>{row.quantity ?? row.huids.length}</HuidTooltip>
                        ) : (
                          (row.quantity ?? dash)
                        )}
                      </td>

                      {/* Weight — a set's weights are entered per piece */}
                      {pieces > 1 ? (
                        <td {...editable(row, "pieceWeights", "whitespace-nowrap text-right font-semibold")}>
                          {isEditing(row, "pieceWeights") ? (
                            <InlineList
                              kind="weight"
                              initial={Array.from({ length: pieces }, (_, i) => numValue(row.pieceWeights[i]))}
                              count={pieces}
                              prefix={prefix}
                              onSave={(v) => saveField(row, "pieceWeights", v)}
                              onCancel={cancel}
                            />
                          ) : row.weight !== null ? (
                            <HuidTooltip lines={lines}>{formatWeight(row.weight)}</HuidTooltip>
                          ) : (
                            dash
                          )}
                        </td>
                      ) : (
                        <td {...editable(row, "weight", "whitespace-nowrap text-right font-semibold")}>
                          {isEditing(row, "weight") ? (
                            <InlineInput
                              initial={numValue(row.weight)}
                              inputMode="decimal"
                              alignRight
                              onSave={(v) => saveField(row, "weight", v)}
                              onCancel={cancel}
                            />
                          ) : row.weight !== null ? (
                            formatWeight(row.weight)
                          ) : (
                            dash
                          )}
                        </td>
                      )}

                      {/* Date of purchase */}
                      <td {...editable(row, "purchaseDate", "whitespace-nowrap")}>
                        {isEditing(row, "purchaseDate") ? (
                          <InlineInput
                            type="date"
                            initial={dateValue(row.purchaseDate)}
                            onSave={(v) => saveField(row, "purchaseDate", v)}
                            onCancel={cancel}
                          />
                        ) : row.purchaseDate ? (
                          <DateText value={row.purchaseDate} />
                        ) : (
                          dash
                        )}
                      </td>

                      {/* Date of sale — rows of 2+ pieces are sold piece by piece */}
                      {sellsByPiece(row) ? (
                        <td
                          onClick={() => setSelling(row)}
                          title={t("inv.sellTitle")}
                          className="cursor-pointer whitespace-nowrap px-4 py-3 hover:bg-amber-50/70"
                        >
                          <SaleCell row={row} />
                        </td>
                      ) : (
                        <td {...editable(row, "saleDate", "whitespace-nowrap")}>
                          {isEditing(row, "saleDate") ? (
                            <InlineInput
                              type="date"
                              initial={dateValue(row.saleDate)}
                              onSave={(v) => saveField(row, "saleDate", v)}
                              onCancel={cancel}
                            />
                          ) : row.saleDate ? (
                            <span className="text-emerald-700">
                              <DateText value={row.saleDate} />
                            </span>
                          ) : (
                            dash
                          )}
                        </td>
                      )}

                      {/* Party name */}
                      <td {...editable(row, "partyName")}>
                        {isEditing(row, "partyName") ? (
                          <InlineInput
                            initial={row.partyName ?? ""}
                            onSave={(v) => saveField(row, "partyName", v)}
                            onCancel={cancel}
                          />
                        ) : row.oldGoldProofId ? (
                          <span className="flex items-center gap-3">
                            <span className="min-w-0">{row.partyName || dash}</span>
                            <ProofThumbs proofId={row.oldGoldProofId} />
                          </span>
                        ) : (
                          row.partyName || dash
                        )}
                      </td>

                      {/* Full edit dialog (sr no., delete) */}
                      <td className="px-2 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setEditing({ mode: "edit", row })}
                          className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                          title={t("inv.editItem")}
                          aria-label={t("inv.editItem")}
                        >
                          <PencilIcon width={16} height={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selling && (
        <SellPiecesModal
          category={category}
          row={rows.find((r) => r.id === selling.id) ?? selling}
          onClose={() => setSelling(null)}
        />
      )}

      {editing && (
        <ItemModal
          category={category}
          row={editing.mode === "edit" ? editing.row : null}
          suggestedSrNo={nextSrNo}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/** Date-of-sale cell of a row sold piece by piece: progress, or the final date. */
function SaleCell({ row }: { row: InventoryItemRow }) {
  const { t } = useI18n();
  const st = itemStock(row);
  if (row.sales.length === 0) {
    return <span className="text-xs font-semibold text-blue-600">{t("inv.sellTitle")} →</span>;
  }
  const prefix = row.srNo !== null ? String(row.srNo) : "#";
  const lines = row.sales.map((s) => ({
    label: formatDateIN(s.date),
    huid: s.pieceIndexes.map((i) => row.huids[i] || `${prefix}.${i + 1}`).join(", "),
    note: `${t("inv.pcs", { count: s.pieces })} · ${formatWeight(saleWeight(s, row))}${
      s.partyName ? ` · ${s.partyName}` : ""
    }`,
  }));
  return (
    <HuidTooltip lines={lines}>
      {st.fullySold && row.saleDate ? (
        <span className="text-emerald-700">
          <DateText value={row.saleDate} />
        </span>
      ) : (
        <span className="chip bg-amber-100 text-amber-800">
          {t("inv.soldOf", { sold: st.soldPieces, qty: st.qty })}
        </span>
      )}
    </HuidTooltip>
  );
}

function ItemModal({
  category,
  row,
  suggestedSrNo,
  onClose,
}: {
  category: InventoryCategory;
  row: InventoryItemRow | null;
  suggestedSrNo: number;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const isSet = !!category.isSet;

  const [srNo, setSrNo] = useState(row ? numValue(row.srNo) : String(suggestedSrNo));
  const [item, setItem] = useState(row?.item ?? "");
  const [purity, setPurity] = useState(numValue(row?.purity));
  const [quantity, setQuantity] = useState(
    row ? numValue(row.quantity ?? (row.huids.length > 1 ? row.huids.length : null)) : ""
  );
  const [huids, setHuids] = useState<string[]>(row?.huids.length ? row.huids : [""]);
  const [pieceWeights, setPieceWeights] = useState<string[]>(
    (row?.pieceWeights ?? []).map((w) => numValue(w))
  );
  const [weight, setWeight] = useState(row ? numValue(row.weight) : "");
  const [purchaseDate, setPurchaseDate] = useState(dateValue(row?.purchaseDate ?? null));
  const [saleDate, setSaleDate] = useState(dateValue(row?.saleDate ?? null));
  const [partyName, setPartyName] = useState(row?.partyName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qtyNum = parseInt(quantity, 10) || 0;
  // A set gets one HUID + weight box per piece once it has more than one piece.
  const pieces = isSet && qtyNum > 1 ? Math.min(qtyNum, 50) : 1;
  const huidSlots = Array.from({ length: pieces }, (_, i) => huids[i] ?? "");
  const weightSlots = Array.from({ length: pieces }, (_, i) => pieceWeights[i] ?? "");
  const anyPieceWeight = pieces > 1 && weightSlots.some((w) => w.trim() !== "");
  const pieceTotal = r3(weightSlots.reduce((n, w) => n + (parseFloat(w) || 0), 0));
  // Any row of 2+ pieces is sold piece by piece (Date of Sale cell).
  const byPiece = qtyNum > 1 || (row?.sales.length ?? 0) > 0;

  function setSlot(setter: typeof setHuids, i: number, value: string) {
    setter((prev) => {
      const next = [...prev];
      while (next.length <= i) next.push("");
      next[i] = value;
      return next;
    });
  }

  async function submit() {
    setError(null);
    setBusy(true);
    const res = await saveInventoryItem({
      id: row?.id,
      category: category.key,
      srNo: srNo.trim() || null,
      item,
      huids: huidSlots,
      quantity: quantity.trim() || null,
      purity: purity.trim() || null,
      weight: anyPieceWeight ? pieceTotal : weight.trim() || null,
      pieceWeights: pieces > 1 ? weightSlots : undefined,
      purchaseDate: purchaseDate || null,
      saleDate: byPiece ? null : saleDate || null,
      partyName,
    });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(errorText(t, res.error));
    }
  }

  async function remove() {
    if (!row || !window.confirm(t("inv.confirmDelete"))) return;
    setBusy(true);
    const res = await deleteInventoryItem(row.id);
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setBusy(false);
      setError(errorText(t, res.error));
    }
  }

  const prefix = srNo.trim() || "#";
  const hasProof = !!row?.oldGold;

  return (
    <InventoryModal
      title={`${t(row ? "inv.editItem" : "inv.add")} · ${categoryLabel(category, lang)}`}
      subtitle={t(isSet ? "inv.setHint" : "inv.allOptional")}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={submit}
      onDelete={row ? remove : undefined}
      wide={hasProof}
    >
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label" htmlFor="inv-sr">{t("inv.srNo")}</label>
          <input
            id="inv-sr"
            className="field"
            inputMode="numeric"
            value={srNo}
            onChange={(e) => setSrNo(e.target.value.replace(/[^\d]/g, ""))}
          />
        </div>
        <div className="col-span-2">
          <label className="label" htmlFor="inv-item">{t("inv.item")}</label>
          <input
            id="inv-item"
            className="field"
            value={item}
            onChange={(e) => setItem(e.target.value)}
            autoFocus
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="inv-purity">{t("mo.purity")}</label>
          <PurityPicker id="inv-purity" value={purity} onChange={setPurity} />
        </div>
        <div>
          <label className="label" htmlFor="inv-qty">{t("inv.quantity")}</label>
          <input
            id="inv-qty"
            className="field"
            inputMode="numeric"
            placeholder="1"
            value={quantity}
            onChange={(e) =>
              setQuantity(e.target.value.replace(/[^\d]/g, "").slice(0, isSet ? 2 : 6))
            }
          />
        </div>
      </div>

      {pieces > 1 ? (
        <div className="space-y-2 rounded-xl border border-amber-100 bg-amber-50/50 p-3">
          <div className="grid grid-cols-[3.5rem_1fr_7.5rem] gap-2 text-xs font-semibold text-gray-500">
            <span />
            <span>{t("inv.huid")}</span>
            <span>{t("inv.pieceWeight")}</span>
          </div>
          {huidSlots.map((h, i) => (
            <div key={i} className="grid grid-cols-[3.5rem_1fr_7.5rem] items-center gap-2">
              <label htmlFor={`inv-huid-${i}`} className="text-sm font-semibold text-gray-700">
                {prefix}.{i + 1}
              </label>
              <input
                id={`inv-huid-${i}`}
                className="field font-mono tracking-wide"
                value={h}
                maxLength={16}
                aria-label={t("inv.pieceHuid", { n: `${prefix}.${i + 1}` })}
                onChange={(e) => setSlot(setHuids, i, e.target.value.toUpperCase())}
              />
              <input
                id={`inv-pw-${i}`}
                className="field text-right"
                inputMode="decimal"
                placeholder="0.000"
                value={weightSlots[i]}
                aria-label={`${prefix}.${i + 1} ${t("inv.pieceWeight")}`}
                onChange={(e) => setSlot(setPieceWeights, i, e.target.value)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div>
          <label className="label" htmlFor="inv-huid">{t("inv.huid")}</label>
          <input
            id="inv-huid"
            className="field font-mono tracking-wide"
            value={huidSlots[0]}
            maxLength={16}
            onChange={(e) => setSlot(setHuids, 0, e.target.value.toUpperCase())}
          />
        </div>
      )}

      <div>
        <label className="label" htmlFor="inv-weight">
          {pieces > 1 ? t("inv.totalWeight") : t("inv.weight")}
        </label>
        <input
          id="inv-weight"
          className={`field ${anyPieceWeight ? "bg-gray-50 font-semibold" : ""}`}
          inputMode="decimal"
          placeholder="0.000"
          value={anyPieceWeight ? String(pieceTotal) : weight}
          readOnly={anyPieceWeight}
          onChange={(e) => setWeight(e.target.value)}
        />
        {anyPieceWeight && <p className="mt-1 text-xs text-gray-400">{t("inv.totalFromPieces")}</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="inv-pdate">{t("inv.purchaseDate")}</label>
          <input
            id="inv-pdate"
            type="date"
            className="field"
            value={purchaseDate}
            onChange={(e) => setPurchaseDate(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="inv-sdate">{t("inv.saleDate")}</label>
          {byPiece ? (
            <p className="rounded-xl bg-gray-50 px-3 py-2.5 text-xs text-gray-500">
              {t("inv.saleDateBySet")}
            </p>
          ) : (
            <input
              id="inv-sdate"
              type="date"
              className="field"
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
            />
          )}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="inv-party">{t("inv.partyName")}</label>
        <input
          id="inv-party"
          className="field"
          value={partyName}
          onChange={(e) => setPartyName(e.target.value)}
        />
      </div>

      {/* Rows saved as old gold before the separate Old Gold form keep their proofs. */}
      {hasProof && row && <OldGoldProofView target={{ itemId: row.id }} />}
    </InventoryModal>
  );
}
