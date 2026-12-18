import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";
import { GOLD_TYPES } from "@/lib/jewellery";

export interface GoldStockRow {
  type: string; // jewellery type key
  quantity: number; // total pieces in stock
}

export interface SilverBoxRow {
  boxNumber: number; // 1–100
  weight: number; // total grams in box
}

export interface StockSnapshot {
  gold: GoldStockRow[]; // types with quantity > 0, catalog order
  goldTotalPieces: number;
  goldTypeCount: number;
  silverBoxes: SilverBoxRow[]; // boxes with weight > 0, ascending
  silverTotalWeight: number; // grams
  silverBoxesUsed: number;
}

// Preserve the catalog ordering when listing gold stock.
const GOLD_ORDER = new Map(GOLD_TYPES.map((t, i) => [t.key, i]));

/** Aggregate the stock ledgers, net of sales, into the current live inventory. */
export async function getStockSnapshot(): Promise<StockSnapshot> {
  const [
    goldGroups,
    silverGroups,
    goldSold,
    silverSold,
    goldUdhari,
    silverUdhari,
  ] = await Promise.all([
    prisma.goldStockEntry.groupBy({
      by: ["type"],
      _sum: { quantity: true },
    }),
    prisma.silverStockEntry.groupBy({
      by: ["boxNumber"],
      _sum: { weight: true },
    }),
    prisma.sale.groupBy({
      by: ["type"],
      where: { metal: "GOLD" },
      _sum: { quantity: true },
    }),
    prisma.sale.groupBy({
      by: ["boxNumber"],
      where: { metal: "SILVER" },
      _sum: { weight: true },
    }),
    // Udhari (credit) sales also deduct stock.
    prisma.udhariSale.groupBy({
      by: ["type"],
      where: { metal: "GOLD" },
      _sum: { quantity: true },
    }),
    prisma.udhariSale.groupBy({
      by: ["boxNumber"],
      where: { metal: "SILVER" },
      _sum: { weight: true },
    }),
  ]);

  // Sold amounts (cash sales + udhari sales) to net out of the stocked totals.
  const goldSoldByType = new Map<string, number>();
  for (const s of [...goldSold, ...goldUdhari]) {
    if (s.type) {
      goldSoldByType.set(
        s.type,
        (goldSoldByType.get(s.type) ?? 0) + (s._sum.quantity ?? 0)
      );
    }
  }
  const silverSoldByBox = new Map<number, number>();
  for (const s of [...silverSold, ...silverUdhari]) {
    if (s.boxNumber != null) {
      silverSoldByBox.set(
        s.boxNumber,
        (silverSoldByBox.get(s.boxNumber) ?? 0) + toNumber(s._sum.weight)
      );
    }
  }

  const gold: GoldStockRow[] = goldGroups
    .map((g) => ({
      type: g.type,
      quantity: (g._sum.quantity ?? 0) - (goldSoldByType.get(g.type) ?? 0),
    }))
    .filter((g) => g.quantity > 0)
    .sort(
      (a, b) =>
        (GOLD_ORDER.get(a.type) ?? 999) - (GOLD_ORDER.get(b.type) ?? 999)
    );

  const silverBoxes: SilverBoxRow[] = silverGroups
    .map((s) => ({
      boxNumber: s.boxNumber,
      weight: toNumber(s._sum.weight) - (silverSoldByBox.get(s.boxNumber) ?? 0),
    }))
    // Round to 3dp to avoid tiny float remainders showing as "used".
    .map((s) => ({ ...s, weight: Math.round(s.weight * 1000) / 1000 }))
    .filter((s) => s.weight > 0)
    .sort((a, b) => a.boxNumber - b.boxNumber);

  return {
    gold,
    goldTotalPieces: gold.reduce((sum, g) => sum + g.quantity, 0),
    goldTypeCount: gold.length,
    silverBoxes,
    silverTotalWeight: silverBoxes.reduce((sum, s) => sum + s.weight, 0),
    silverBoxesUsed: silverBoxes.length,
  };
}
