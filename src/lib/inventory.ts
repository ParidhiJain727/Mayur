// Catalog of inventory categories (Gold Inventory section), with English +
// Hindi labels. `key` is stored in the DB; labels are display-only.
//
// Every ornament is tracked the same way: item rows with HUID, sr no., item,
// purity, quantity, weight, purchase/sale date and party name.
//
// Set categories are bought in sets of 2, 4 … but sold one by one; each piece
// has its own HUID and weight, all kept under a single sr no.

export interface InventoryCategory {
  key: string;
  en: string;
  hi: string;
  isSet?: boolean;
}

export const GOLD_INVENTORY_CATEGORIES: InventoryCategory[] = [
  { key: "haar", en: "Haar (Necklace)", hi: "हार" },
  { key: "bangle", en: "Bangle", hi: "चूड़ी", isSet: true },
  { key: "bracelet", en: "Bracelet", hi: "ब्रेसलेट" },
  { key: "kaanchain", en: "Kaan Chain", hi: "कान चेन", isSet: true },
  { key: "jhumka-latkan", en: "Jhumka Latkan", hi: "झुमका लटकन", isSet: true },
  { key: "bali", en: "Bali", hi: "बाली", isSet: true },
  { key: "mangalsutra", en: "Mangalsutra", hi: "मंगलसूत्र" },
  { key: "mangalsutra-pendant", en: "Mangalsutra Pendant", hi: "मंगलसूत्र पेंडेंट" },
  { key: "butti", en: "Butti", hi: "बुट्टी", isSet: true },
  { key: "chain", en: "Chain", hi: "चेन" },
  { key: "chain-pendant", en: "Chain Pendant", hi: "चेन पेंडेंट" },
  { key: "ring", en: "Ring", hi: "अंगूठी" },
  { key: "dule-nathani", en: "Dule + Nathani", hi: "डुले + नथनी" },
  { key: "mani", en: "Mani", hi: "मणि" },
  { key: "bugdi", en: "Bugdi", hi: "बुगड़ी" },
  { key: "satvi", en: "Satvi", hi: "सतवी" },
  { key: "pipe-screw", en: "Pipe + Screw", hi: "पाइप + स्क्रू" },
  { key: "tika", en: "Tika", hi: "टीका" },
  { key: "nath", en: "Nath", hi: "नथ" },
  { key: "fassa-kadi", en: "Fassa + Kadi", hi: "फस्सा + कड़ी" },
  { key: "taar", en: "Taar", hi: "तार" },
  { key: "coins", en: "Coins", hi: "सिक्के" },
  { key: "fuli", en: "Fuli (stone, single stone, plain)", hi: "फुली (स्टोन, सिंगल स्टोन, प्लेन)" },
];

const BY_KEY = new Map(GOLD_INVENTORY_CATEGORIES.map((c) => [c.key, c]));

export function getGoldCategory(key: string): InventoryCategory | undefined {
  return BY_KEY.get(key);
}

export function categoryLabel(c: InventoryCategory, lang: string): string {
  return lang === "hi" ? c.hi : c.en;
}

// ─── Piece-wise stock of an item ─────────────────────────────────────────────
// Sets of 2+ pieces are sold piece by piece (InventorySale rows); anything
// else is sold whole by setting its sale date.

export interface PieceSaleLike {
  pieces: number;
  weight: number | null; // null = an even share of the set weight
}

export interface ItemStockInput {
  quantity: number | null;
  weight: number | null;
  saleDate: unknown; // only checked for presence
  sales: PieceSaleLike[];
}

/** Grams a sale took out of its item. */
export function saleWeight(sale: PieceSaleLike, item: Pick<ItemStockInput, "quantity" | "weight">): number {
  if (sale.weight !== null) return sale.weight;
  const qty = Math.max(item.quantity ?? 1, 1);
  return ((item.weight ?? 0) * sale.pieces) / qty;
}

/** Total pieces, what has been sold and what is left of an item. */
export function itemStock(item: ItemStockInput) {
  const qty = Math.max(item.quantity ?? 1, 1);
  const weight = item.weight ?? 0;
  if (item.sales.length === 0) {
    const sold = !!item.saleDate;
    return {
      qty,
      soldPieces: sold ? qty : 0,
      remainingPieces: sold ? 0 : qty,
      remainingWeight: sold ? 0 : weight,
      fullySold: sold,
    };
  }
  const soldPieces = item.sales.reduce((n, s) => n + s.pieces, 0);
  const soldWeight = item.sales.reduce((n, s) => n + saleWeight(s, item), 0);
  const remainingPieces = Math.max(qty - soldPieces, 0);
  return {
    qty,
    soldPieces,
    remainingPieces,
    remainingWeight: remainingPieces === 0 ? 0 : Math.max(Math.round((weight - soldWeight) * 1000) / 1000, 0),
    fullySold: remainingPieces === 0,
  };
}

/**
 * Whether an item's sale is recorded piece by piece (any row of 2+ pieces, e.g.
 * 1 bangle of a pair or 2 of 10 coins) rather than as one sale date.
 */
export function sellsByPiece(item: { quantity: number | null; sales: unknown[] }): boolean {
  return (item.quantity ?? 1) > 1 || item.sales.length > 0;
}
