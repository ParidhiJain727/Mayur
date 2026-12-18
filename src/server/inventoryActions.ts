"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getGoldCategory } from "@/lib/inventory";
import { Prisma } from "@prisma/client";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Only the gold inventory manager or an admin may touch the gold inventory. */
async function requireGoldAccess() {
  const session = await getSession("gold");
  if (!session) return null;
  if (session.role !== "admin" && session.role !== "gold") return null;
  return session;
}

/** yyyy-mm-dd → Date at local noon (avoids a TZ day-shift); blank → null. */
function parseOptionalDate(value?: string | null): Date | null | "invalid" {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return "invalid";
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Optional non-negative number; blank → null. */
function parseOptionalNumber(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return "invalid";
  return n;
}

function refresh(category: string) {
  revalidatePath("/gold");
  revalidatePath(`/gold/${category}`);
}

// ─── Old gold: seller's ID proof, photo and signature ───────────────────────

export interface OldGoldInput {
  idProofPhoto: string; // JPEG data URL
  sellerPhoto: string; // JPEG data URL
  signature: string; // PNG data URL
}

/** Photos are downscaled JPEGs (~50–150 KB); anything far larger is rejected. */
const MAX_IMAGE_CHARS = 1_500_000;

function checkOldGold(p: OldGoldInput | null | undefined): OldGoldInput | null | { error: string } {
  if (!p) return null;
  const ok = (v: unknown) =>
    typeof v === "string" && v.startsWith("data:image/") && v.length <= MAX_IMAGE_CHARS;
  if (!ok(p.idProofPhoto)) return { error: "inv.errOldGoldIdProof" };
  if (!ok(p.sellerPhoto)) return { error: "inv.errOldGoldPhoto" };
  if (!ok(p.signature)) return { error: "inv.errOldGoldSignature" };
  return { idProofPhoto: p.idProofPhoto, sellerPhoto: p.sellerPhoto, signature: p.signature };
}

/** Load the old-gold proof of one item (images are only fetched here). */
export async function getOldGoldProof(
  target: { itemId: string }
): Promise<{ ok: true; proof: OldGoldInput & { createdAt: string } } | { ok: false; error: string }> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };
  const proof = await prisma.oldGoldProof.findFirst({
    where: { itemId: target.itemId, item: { metal: "GOLD" } },
  });
  if (!proof) return { ok: false, error: "inv.errGeneric" };
  return {
    ok: true,
    proof: {
      idProofPhoto: proof.idProofPhoto,
      sellerPhoto: proof.sellerPhoto,
      signature: proof.signature,
      createdAt: proof.createdAt.toISOString(),
    },
  };
}

// ─── Items ───────────────────────────────────────────────────────────────────

/** Most pieces one row may hold: a set gets a HUID/weight box per piece. */
const MAX_SET_PIECES = 50;
const MAX_PIECES = 100_000;

export interface InventoryItemInput {
  id?: string; // present = edit
  category: string;
  srNo?: number | string | null;
  item?: string | null;
  huids?: string[]; // one per piece (set categories), else at most one
  quantity?: number | string | null; // pieces in this row
  purity?: number | string | null; // %
  oldGold?: OldGoldInput | null; // "Old gold" bought from a person: seller's proofs
  weight?: number | string | null; // total grams (ignored for a set when piece weights are given)
  pieceWeights?: (number | string | null)[]; // sets: grams per piece
  purchaseDate?: string | null; // yyyy-mm-dd
  saleDate?: string | null; // yyyy-mm-dd
  partyName?: string | null;
}

export async function saveInventoryItem(input: InventoryItemInput): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };

  const cat = getGoldCategory(input.category);
  if (!cat) return { ok: false, error: "inv.errCategory" };

  const srNo = parseOptionalNumber(input.srNo);
  if (srNo === "invalid" || (srNo !== null && !Number.isInteger(srNo))) {
    return { ok: false, error: "inv.errSrNo" };
  }
  let weight = parseOptionalNumber(input.weight);
  if (weight === "invalid") return { ok: false, error: "inv.errWeight" };

  const quantity = parseOptionalNumber(input.quantity);
  const maxQty = cat.isSet ? MAX_SET_PIECES : MAX_PIECES;
  if (quantity === "invalid" || (quantity !== null && (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQty))) {
    return { ok: false, error: cat.isSet ? "inv.errQty" : "inv.errQtyAny" };
  }

  const purity = parseOptionalNumber(input.purity);
  if (purity === "invalid" || (purity !== null && (purity <= 0 || purity > 100))) {
    return { ok: false, error: "inv.errPurity" };
  }

  const purchaseDate = parseOptionalDate(input.purchaseDate);
  const saleDate = parseOptionalDate(input.saleDate);
  if (purchaseDate === "invalid" || saleDate === "invalid") {
    return { ok: false, error: "inv.errDate" };
  }

  // HUIDs: one slot per piece for a set; at most one otherwise. Blank slots are
  // kept inside a set so piece numbering (1.1, 1.2 …) stays stable.
  const pieces = cat.isSet ? Math.max(quantity ?? 1, 1) : 1;
  const raw = (input.huids ?? []).slice(0, pieces).map((h) => (h ?? "").trim().toUpperCase());
  const huids = raw.some(Boolean) ? raw : [];

  // A set's piece weights: one per piece; when any is given, the row's weight
  // is their sum. Otherwise the typed total weight stands.
  let pieceWeights: (number | null)[] | null = null;
  if (cat.isSet && pieces > 1 && input.pieceWeights) {
    const pw = input.pieceWeights.slice(0, pieces).map(parseOptionalNumber);
    if (pw.some((x) => x === "invalid")) return { ok: false, error: "inv.errWeight" };
    const vals = pw as (number | null)[];
    if (vals.some((x) => x !== null)) {
      pieceWeights = Array.from({ length: pieces }, (_, i) => vals[i] ?? null);
      weight = Math.round(pieceWeights.reduce<number>((n, x) => n + (x ?? 0), 0) * 1000) / 1000;
    }
  }

  const item = input.item?.trim() || null;
  const partyName = input.partyName?.trim() || null;
  const oldGold = checkOldGold(input.oldGold);
  if (oldGold && "error" in oldGold) return { ok: false, error: oldGold.error };

  if (
    !oldGold &&
    srNo === null &&
    !item &&
    huids.length === 0 &&
    weight === null &&
    !purchaseDate &&
    !saleDate &&
    !partyName &&
    quantity === null &&
    purity === null
  ) {
    return { ok: false, error: "inv.errEmpty" };
  }

  const data = {
    srNo,
    item,
    huids,
    quantity,
    weight,
    pieceWeights: pieceWeights ?? Prisma.DbNull,
    purity,
    purchaseDate,
    saleDate,
    partyName,
  };

  // A row of 2+ pieces is sold piece by piece (recordPieceSale), so its sale
  // date is derived from those sales rather than typed in.
  const existingSales = input.id
    ? await prisma.inventorySale.findMany({
        where: { itemId: input.id },
        select: { date: true, pieces: true, pieceIndexes: true },
      })
    : [];
  if ((quantity ?? 1) > 1 || existingSales.length > 0) {
    const qty = Math.max(quantity ?? 1, 1);
    const sold = existingSales.reduce((n, x) => n + x.pieces, 0);
    const maxIndex = Math.max(-1, ...existingSales.flatMap((x) => x.pieceIndexes));
    if (qty < sold || qty <= maxIndex) return { ok: false, error: "inv.errQtyBelowSold" };
    data.saleDate = derivedSaleDate(qty, existingSales);
  }

  if (input.id) {
    const existing = await prisma.inventoryItem.findFirst({
      where: { id: input.id, metal: "GOLD", category: cat.key },
      select: { id: true, oldGoldProof: { select: { id: true } } },
    });
    if (!existing) return { ok: false, error: "inv.errGeneric" };
    await prisma.inventoryItem.update({
      where: { id: existing.id },
      // Proofs are a record: added once, never replaced from an edit.
      data: {
        ...data,
        ...(oldGold && !existing.oldGoldProof
          ? { oldGoldProof: { create: { ...oldGold, createdBy: session.username } } }
          : {}),
      },
    });
  } else {
    await prisma.inventoryItem.create({
      data: {
        ...data,
        metal: "GOLD",
        category: cat.key,
        createdBy: session.username,
        ...(oldGold ? { oldGoldProof: { create: { ...oldGold, createdBy: session.username } } } : {}),
      },
    });
  }

  refresh(cat.key);
  return { ok: true };
}

export async function deleteInventoryItem(id: string): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };

  const existing = await prisma.inventoryItem.findFirst({
    where: { id, metal: "GOLD" },
    select: { id: true, category: true },
  });
  if (!existing) return { ok: false, error: "inv.errGeneric" };

  await prisma.inventoryItem.delete({ where: { id: existing.id } });
  refresh(existing.category);
  return { ok: true };
}

// ─── Piece-wise sales of a set ───────────────────────────────────────────────

/** A set's sale date: when its last piece went, or null while pieces remain. */
function derivedSaleDate(qty: number, sales: { date: Date; pieces: number }[]): Date | null {
  const sold = sales.reduce((n, x) => n + x.pieces, 0);
  if (sold < qty || sales.length === 0) return null;
  return sales.reduce((d, x) => (x.date > d ? x.date : d), sales[0].date);
}

async function syncSaleDate(tx: Prisma.TransactionClient, itemId: string) {
  const item = await tx.inventoryItem.findUnique({
    where: { id: itemId },
    select: { quantity: true, sales: { select: { date: true, pieces: true } } },
  });
  if (!item) return;
  await tx.inventoryItem.update({
    where: { id: itemId },
    data: { saleDate: derivedSaleDate(Math.max(item.quantity ?? 1, 1), item.sales) },
  });
}

export interface PieceSaleInput {
  itemId: string;
  date: string; // yyyy-mm-dd (required: it is the date of sale)
  pieceIndexes: number[]; // which pieces (0-based); their count is the pieces sold
  weight?: number | string | null; // grams sold; blank = share of the set weight
  partyName?: string | null;
}

/** Sell some pieces of a set (e.g. 1 bangle of a pair). */
export async function recordPieceSale(input: PieceSaleInput): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };

  const date = parseOptionalDate(input.date);
  if (!date || date === "invalid") return { ok: false, error: "inv.errSaleDate" };
  const weight = parseOptionalNumber(input.weight);
  if (weight === "invalid") return { ok: false, error: "inv.errWeight" };

  const item = await prisma.inventoryItem.findFirst({
    where: { id: input.itemId, metal: "GOLD" },
    select: { id: true, category: true, quantity: true, sales: { select: { pieceIndexes: true } } },
  });
  if (!item || !getGoldCategory(item.category)) return { ok: false, error: "inv.errGeneric" };

  const qty = Math.max(item.quantity ?? 1, 1);
  const taken = new Set(item.sales.flatMap((x) => x.pieceIndexes));
  const indexes = [...new Set((input.pieceIndexes ?? []).map((n) => Math.trunc(Number(n))))].sort((a, b) => a - b);
  if (indexes.length === 0) return { ok: false, error: "inv.errPickPieces" };
  if (indexes.some((i) => !Number.isFinite(i) || i < 0 || i >= qty || taken.has(i))) {
    return { ok: false, error: "inv.errPieceSold" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.inventorySale.create({
      data: {
        itemId: item.id,
        date,
        pieces: indexes.length,
        pieceIndexes: indexes,
        weight,
        partyName: input.partyName?.trim() || null,
        createdBy: session.username,
      },
    });
    await syncSaleDate(tx, item.id);
  });

  refresh(item.category);
  revalidatePath(`/gold/tally/${item.category}`);
  return { ok: true };
}

/** Undo a piece sale (the pieces go back into stock). */
export async function deletePieceSale(saleId: string): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };

  const sale = await prisma.inventorySale.findFirst({
    where: { id: saleId, item: { metal: "GOLD" } },
    select: { id: true, itemId: true, item: { select: { category: true } } },
  });
  if (!sale) return { ok: false, error: "inv.errGeneric" };

  await prisma.$transaction(async (tx) => {
    await tx.inventorySale.delete({ where: { id: sale.id } });
    await syncSaleDate(tx, sale.itemId);
  });

  refresh(sale.item.category);
  revalidatePath(`/gold/tally/${sale.item.category}`);
  return { ok: true };
}

// ─── Old gold (bhangar) purchases ────────────────────────────────────────────

export interface OldGoldLineInput {
  ornament: string; // inventory category key, or "other"
  ornamentOther?: string | null; // name, when ornament = "other"
  huid?: string | null;
  weight: number | string | null; // grams (required)
  purity?: number | string | null; // %
  amount?: number | string | null; // ₹ paid
}

export interface OldGoldPurchaseInput {
  srNo?: number | string | null; // purchase number (defaults to the next one)
  date?: string | null; // yyyy-mm-dd (defaults to today)
  sellerName?: string | null;
  lines: OldGoldLineInput[];
  proof: OldGoldInput; // seller's ID proof, photo and signature (required)
}

/**
 * Record old gold bought from a person: one line per ornament with its weight,
 * purity, fine weight (weight × purity / 100, worked out here) and amount, plus
 * the seller's ID proof, photo and signature.
 */
export async function saveOldGoldPurchase(input: OldGoldPurchaseInput): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };

  const date = parseOptionalDate(input.date) ?? new Date();
  if (date === "invalid") return { ok: false, error: "inv.errDate" };

  const lines = [];
  for (const l of input.lines ?? []) {
    const isOther = l.ornament === "other";
    const other = l.ornamentOther?.trim() || null;
    if (isOther ? !other : !getGoldCategory(l.ornament)) return { ok: false, error: "og.errOrnament" };
    const weight = parseOptionalNumber(l.weight);
    if (weight === "invalid" || weight === null || weight <= 0) return { ok: false, error: "og.errWeight" };
    const purity = parseOptionalNumber(l.purity);
    if (purity === "invalid" || (purity !== null && (purity <= 0 || purity > 100))) {
      return { ok: false, error: "inv.errPurity" };
    }
    const amount = parseOptionalNumber(l.amount);
    if (amount === "invalid") return { ok: false, error: "og.errAmount" };
    lines.push({
      position: lines.length,
      ornament: isOther ? "other" : l.ornament,
      ornamentOther: isOther ? other : null,
      huid: l.huid?.trim().toUpperCase() || null,
      weight,
      purity,
      fineWeight: purity === null ? null : Math.round(weight * purity * 10) / 1000,
      amount,
    });
  }
  if (lines.length === 0) return { ok: false, error: "og.errNoLines" };

  const proof = checkOldGold(input.proof);
  if (!proof) return { ok: false, error: "inv.errOldGoldIdProof" };
  if ("error" in proof) return { ok: false, error: proof.error };

  let srNo = parseOptionalNumber(input.srNo);
  if (srNo === "invalid" || (srNo !== null && !Number.isInteger(srNo))) {
    return { ok: false, error: "inv.errSrNo" };
  }
  if (srNo === null) {
    const max = await prisma.oldGoldPurchase.aggregate({ where: { metal: "GOLD" }, _max: { srNo: true } });
    srNo = (max._max.srNo ?? 0) + 1;
  }

  await prisma.oldGoldPurchase.create({
    data: {
      metal: "GOLD",
      srNo,
      date,
      sellerName: input.sellerName?.trim() || null,
      createdBy: session.username,
      lines: { create: lines },
      proof: { create: { ...proof, createdBy: session.username } },
    },
  });

  revalidatePath("/gold/bhangar");
  return { ok: true };
}

/** Delete an old-gold purchase (its lines and proofs go with it). */
export async function deleteOldGoldPurchase(id: string): Promise<ActionResult> {
  const session = await requireGoldAccess();
  if (!session) return { ok: false, error: "inv.errAuth" };
  const found = await prisma.oldGoldPurchase.findFirst({ where: { id, metal: "GOLD" }, select: { id: true } });
  if (!found) return { ok: false, error: "inv.errGeneric" };
  await prisma.oldGoldPurchase.delete({ where: { id: found.id } });
  revalidatePath("/gold/bhangar");
  return { ok: true };
}
