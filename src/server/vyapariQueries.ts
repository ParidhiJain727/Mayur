import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";

/**
 * All dealers for the Vyapari Diary list, each with its purchase count and
 * running IN totals (₹ and fine gold are tracked separately — different units).
 * Most-recently-active first.
 */
export async function listDealers() {
  // Totals are summed in the database (one row per dealer + direction) rather
  // than loading every diary entry of every dealer.
  const [dealers, totals] = await Promise.all([
    prisma.dealer.findMany({ select: { id: true, name: true } }),
    prisma.vyapariEntry.groupBy({
      by: ["dealerId", "direction"],
      _count: { _all: true },
      _sum: { amount: true, fineGold: true },
      _max: { date: true },
    }),
  ]);

  const byDealer = new Map<
    string,
    { entryCount: number; inAmount: number; inFineGold: number; lastDate: Date | null }
  >();
  for (const g of totals) {
    const cur =
      byDealer.get(g.dealerId) ?? { entryCount: 0, inAmount: 0, inFineGold: 0, lastDate: null };
    cur.entryCount += g._count._all;
    if (g.direction === "IN") {
      cur.inAmount += toNumber(g._sum.amount);
      cur.inFineGold += toNumber(g._sum.fineGold);
    }
    const last = g._max.date;
    if (last && (!cur.lastDate || last > cur.lastDate)) cur.lastDate = last;
    byDealer.set(g.dealerId, cur);
  }

  return dealers
    .map((d) => ({
      id: d.id,
      name: d.name,
      ...(byDealer.get(d.id) ?? { entryCount: 0, inAmount: 0, inFineGold: 0, lastDate: null }),
    }))
    .sort((a, b) => {
      const at = a.lastDate ? a.lastDate.getTime() : 0;
      const bt = b.lastDate ? b.lastDate.getTime() : 0;
      return bt - at || a.name.localeCompare(b.name);
    });
}

interface DiaryEntry {
  id: string;
  amount: number | null;
  fineGold: number | null;
  note: string | null;
  date: Date;
}

/**
 * A single dealer's diary: entries split into IN (left column) and OUT (right
 * column), each with ₹ and fine-gold subtotals kept separate.
 */
export async function getDealerDiary(id: string) {
  const dealer = await prisma.dealer.findUnique({
    where: { id },
    include: { entries: { orderBy: { date: "desc" } } },
  });
  if (!dealer) return null;

  const toRow = (e: (typeof dealer.entries)[number]): DiaryEntry => ({
    id: e.id,
    amount: e.amount != null ? toNumber(e.amount) : null,
    fineGold: e.fineGold != null ? toNumber(e.fineGold) : null,
    note: e.note,
    date: e.date,
  });

  const inEntries = dealer.entries.filter((e) => e.direction === "IN").map(toRow);
  const outEntries = dealer.entries.filter((e) => e.direction === "OUT").map(toRow);

  // Subtotals follow each row's highlight: a row with fine gold contributes to
  // the gold subtotal; a row without fine gold contributes its ₹ amount. This
  // keeps the diary's ₹ subtotal in step with what's shown per row (a both-filled
  // payment highlights fine gold here; its ₹ is a dashboard money-out instead).
  const sumAmount = (rows: DiaryEntry[]) =>
    rows.reduce((s, r) => s + (r.fineGold == null ? r.amount ?? 0 : 0), 0);
  const sumGold = (rows: DiaryEntry[]) =>
    rows.reduce((s, r) => s + (r.fineGold ?? 0), 0);

  return {
    id: dealer.id,
    name: dealer.name,
    note: dealer.note,
    createdAt: dealer.createdAt,
    inEntries,
    outEntries,
    inAmount: sumAmount(inEntries),
    inFineGold: sumGold(inEntries),
    outAmount: sumAmount(outEntries),
    outFineGold: sumGold(outEntries),
  };
}

/** Distinct dealer names, for the Stock Purchase form's suggestions. */
export async function listDealerNames(): Promise<string[]> {
  const dealers = await prisma.dealer.findMany({
    orderBy: { name: "asc" },
    select: { name: true },
  });
  return dealers.map((d) => d.name);
}
