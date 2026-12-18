import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";
import { GOLD_INVENTORY_CATEGORIES, getGoldCategory, itemStock, saleWeight } from "@/lib/inventory";
import { buildTally, dayKey, type Tally, type TallyEvent } from "@/lib/tally";

// Plain, client-serialisable shapes (no Prisma Decimal / Date objects).

export interface PieceSaleRow {
  id: string;
  date: string;
  pieces: number;
  pieceIndexes: number[];
  weight: number | null;
  partyName: string | null;
}

export interface InventoryItemRow {
  id: string;
  srNo: number | null;
  item: string | null;
  huids: string[];
  quantity: number | null;
  weight: number | null;
  pieceWeights: (number | null)[]; // sets: grams per piece (empty when not given)
  purity: number | null; // %
  purchaseDate: string | null;
  saleDate: string | null;
  partyName: string | null;
  sales: PieceSaleRow[]; // piece-wise sales, oldest first
  oldGold: boolean; // bought as old gold (seller's proofs on file)
  oldGoldProofId: string | null; // images served by /api/gold/proof/[id]/[kind]
}

export interface CategorySummary {
  key: string;
  count: number; // rows (sr nos.) not fully sold
  pieces: number; // pieces still in stock
  weight: number; // grams still in stock
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);
const num = (v: Parameters<typeof toNumber>[0]) =>
  v === null || v === undefined ? null : toNumber(v);

/** A stored pieceWeights JSON value → [number | null, …] (anything else → []). */
function parsePieceWeights(v: unknown): (number | null)[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === "number" && Number.isFinite(x) ? x : null));
}

/** Per-category totals for the gold inventory dashboard. */
export async function getGoldInventorySummary(): Promise<Record<string, CategorySummary>> {
  const items = await prisma.inventoryItem.findMany({
    where: { metal: "GOLD" },
    select: {
      category: true,
      quantity: true,
      weight: true,
      saleDate: true,
      sales: { select: { pieces: true, weight: true } },
    },
  });

  const out: Record<string, CategorySummary> = {};
  for (const c of GOLD_INVENTORY_CATEGORIES) {
    out[c.key] = { key: c.key, count: 0, pieces: 0, weight: 0 };
  }
  for (const it of items) {
    const s = out[it.category];
    if (!s) continue;
    const st = itemStock({
      quantity: it.quantity,
      weight: num(it.weight),
      saleDate: it.saleDate,
      sales: it.sales.map((x) => ({ pieces: x.pieces, weight: num(x.weight) })),
    });
    if (st.fullySold) continue;
    s.count += 1;
    s.pieces += st.remainingPieces;
    s.weight += st.remainingWeight;
  }
  return out;
}

/** All items in a category, ordered by sr no. (blank sr nos. last). */
export async function getGoldCategoryItems(category: string): Promise<InventoryItemRow[]> {
  const rows = await prisma.inventoryItem.findMany({
    where: { metal: "GOLD", category },
    orderBy: [{ srNo: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    include: {
      sales: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
      oldGoldProof: { select: { id: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    srNo: r.srNo,
    item: r.item,
    huids: r.huids,
    quantity: r.quantity,
    weight: num(r.weight),
    pieceWeights: parsePieceWeights(r.pieceWeights),
    purity: num(r.purity),
    purchaseDate: iso(r.purchaseDate),
    saleDate: iso(r.saleDate),
    partyName: r.partyName,
    sales: r.sales.map((x) => ({
      id: x.id,
      date: x.date.toISOString(),
      pieces: x.pieces,
      pieceIndexes: x.pieceIndexes,
      weight: num(x.weight),
      partyName: x.partyName,
    })),
    oldGold: !!r.oldGoldProof,
    oldGoldProofId: r.oldGoldProof?.id ?? null,
  }));
}

// ─── Stock tally ─────────────────────────────────────────────────────────────

type ItemForTally = {
  category: string;
  srNo: number | null;
  huids: string[];
  quantity: number | null;
  weight: Parameters<typeof toNumber>[0];
  purity: Parameters<typeof toNumber>[0];
  purchaseDate: Date | null;
  saleDate: Date | null;
  sales: { date: Date; pieces: number; pieceIndexes: number[]; weight: Parameters<typeof toNumber>[0] }[];
};

const TALLY_SELECT = {
  category: true,
  srNo: true,
  huids: true,
  quantity: true,
  weight: true,
  purity: true,
  purchaseDate: true,
  saleDate: true,
  sales: { select: { date: true, pieces: true, pieceIndexes: true, weight: true } },
} as const;

/**
 * An item is a purchase on its purchase date (+ its weight and pieces) and a
 * sale on its sale date (− the same). A row sold piece by piece instead has
 * one sale per InventorySale row (− the pieces and grams sold that day). An
 * item with no purchase date is counted as opening stock, so selling it later
 * still balances. Fine weight = weight × purity / 100 (an item without a
 * purity adds no fine weight).
 */
function itemEvents(items: ItemForTally[]): TallyEvent[] {
  const events: TallyEvent[] = [];
  for (const it of items) {
    const w = toNumber(it.weight);
    const q = Math.max(it.quantity ?? 1, 1);
    const pct = it.purity === null || it.purity === undefined ? 0 : toNumber(it.purity) / 100;
    const allHuids = it.huids.filter(Boolean);
    events.push({
      day: dayKey(it.purchaseDate),
      plusWeight: w, minusWeight: 0, plusQty: q, minusQty: 0,
      plusFine: w * pct,
      move: { dir: "in", srNo: it.srNo, huids: allHuids, weight: w, pieces: q },
    });
    if (it.sales.length > 0) {
      for (const sale of it.sales) {
        const sw = saleWeight({ pieces: sale.pieces, weight: num(sale.weight) }, { quantity: it.quantity, weight: w });
        events.push({
          day: dayKey(sale.date),
          plusWeight: 0, minusWeight: sw, plusQty: 0, minusQty: sale.pieces,
          minusFine: sw * pct,
          move: {
            dir: "out",
            srNo: it.srNo,
            huids: sale.pieceIndexes.map((i) => it.huids[i]).filter(Boolean),
            weight: Math.round(sw * 1000) / 1000,
            pieces: sale.pieces,
          },
        });
      }
    } else if (it.saleDate) {
      events.push({
        day: dayKey(it.saleDate),
        plusWeight: 0, minusWeight: w, plusQty: 0, minusQty: q,
        minusFine: w * pct,
        move: { dir: "out", srNo: it.srNo, huids: allHuids, weight: w, pieces: q },
      });
    }
  }
  return events;
}

export type CategoryTally = Tally & {
  /** Grams of this ornament (ever bought) with no purity — left out of fine weight. */
  noPurityWeight: number;
};

/** Day-by-day tally for one gold category (null if the category is unknown). */
export async function getGoldTally(category: string): Promise<CategoryTally | null> {
  const cat = getGoldCategory(category);
  if (!cat) return null;
  const items = await prisma.inventoryItem.findMany({
    where: { metal: "GOLD", category: cat.key },
    select: TALLY_SELECT,
  });
  const noPurityWeight = items
    .filter((i) => i.purity === null)
    .reduce((n, i) => n + toNumber(i.weight), 0);
  return { ...buildTally(itemEvents(items)), noPurityWeight: Math.round(noPurityWeight * 1000) / 1000 };
}

export interface TallySummary {
  weight: number; // closing weight
  qty: number; // closing quantity
  days: number; // days with a purchase or sale
  lastDay: string | null;
}

/** Closing weight / quantity per category, for the Stock Tally cards. */
export async function getGoldTallySummary(): Promise<Record<string, TallySummary>> {
  const items = await prisma.inventoryItem.findMany({
    where: { metal: "GOLD" },
    select: TALLY_SELECT,
  });

  const out: Record<string, TallySummary> = {};
  for (const c of GOLD_INVENTORY_CATEGORIES) {
    const t = buildTally(itemEvents(items.filter((i) => i.category === c.key)));
    out[c.key] = {
      weight: t.closing.weight,
      qty: t.closing.qty,
      days: t.rows.length,
      lastDay: t.rows.length ? t.rows[t.rows.length - 1].day : null,
    };
  }
  return out;
}

// ─── Old gold (bhangar) ──────────────────────────────────────────────────────

export interface OldGoldLineRow {
  ornament: string; // category key, or "other"
  ornamentOther: string | null;
  huid: string | null;
  weight: number;
  purity: number | null;
  fineWeight: number | null;
  amount: number | null;
}

export interface OldGoldPurchaseRow {
  id: string;
  srNo: number | null;
  date: string;
  sellerName: string | null;
  lines: OldGoldLineRow[];
  weight: number;
  fine: number;
  amount: number;
  proofId: string | null; // images served by /api/gold/proof/[id]/[kind]
}

/** Next purchase number for a new old-gold purchase. */
export async function nextOldGoldSrNo(): Promise<number> {
  const max = await prisma.oldGoldPurchase.aggregate({ where: { metal: "GOLD" }, _max: { srNo: true } });
  return (max._max.srNo ?? 0) + 1;
}

/** Every old-gold purchase, newest first, with its lines and totals. */
export async function getOldGoldPurchases(): Promise<OldGoldPurchaseRow[]> {
  const rows = await prisma.oldGoldPurchase.findMany({
    where: { metal: "GOLD" },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: {
      lines: { orderBy: { position: "asc" } },
      proof: { select: { id: true } },
    },
  });
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  return rows.map((p) => {
    const lines = p.lines.map((l) => ({
      ornament: l.ornament,
      ornamentOther: l.ornamentOther,
      huid: l.huid,
      weight: toNumber(l.weight),
      purity: num(l.purity),
      fineWeight: num(l.fineWeight),
      amount: num(l.amount),
    }));
    return {
      id: p.id,
      srNo: p.srNo,
      date: p.date.toISOString(),
      sellerName: p.sellerName,
      lines,
      weight: r3(lines.reduce((n, l) => n + l.weight, 0)),
      fine: r3(lines.reduce((n, l) => n + (l.fineWeight ?? 0), 0)),
      amount: Math.round(lines.reduce((n, l) => n + (l.amount ?? 0), 0) * 100) / 100,
      proofId: p.proof?.id ?? null,
    };
  });
}

export interface BhangarDay {
  day: string; // yyyy-mm-dd
  purchases: number;
  pieces: number; // ornament lines
  weight: number; // grams bought that day
  fine: number; // fine grams bought that day
  amount: number; // ₹ paid that day
  closeWeight: number; // running total of old gold held at day end
  closeFine: number;
  purchaseIds: string[]; // that day's purchases (for the hover details)
}

/** Day-by-day old-gold register (oldest first), from the purchases. */
export function bhangarTally(purchases: OldGoldPurchaseRow[]): BhangarDay[] {
  const byDay = new Map<string, Omit<BhangarDay, "closeWeight" | "closeFine">>();
  for (const p of [...purchases].reverse()) {
    const day = dayKey(new Date(p.date))!;
    const d = byDay.get(day) ?? { day, purchases: 0, pieces: 0, weight: 0, fine: 0, amount: 0, purchaseIds: [] };
    d.purchaseIds.push(p.id);
    d.purchases += 1;
    d.pieces += p.lines.length;
    d.weight += p.weight;
    d.fine += p.fine;
    d.amount += p.amount;
    byDay.set(day, d);
  }
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  let w = 0;
  let f = 0;
  return [...byDay.keys()].sort().map((k) => {
    const d = byDay.get(k)!;
    w = r3(w + d.weight);
    f = r3(f + d.fine);
    return {
      ...d,
      weight: r3(d.weight),
      fine: r3(d.fine),
      amount: Math.round(d.amount * 100) / 100,
      closeWeight: w,
      closeFine: f,
    };
  });
}
