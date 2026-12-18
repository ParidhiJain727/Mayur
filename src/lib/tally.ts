// Stock tally: a day-by-day register of one ornament's weight and quantity,
// derived from its purchase/sale events. Only days with a purchase or sale get
// a row. Each row: start-of-day totals, what came in (+), what went out (−),
// and end-of-day totals (= start + in − out); the next row starts where the
// previous one ended.

/** What moved: shown when hovering a tally row. */
export interface TallyMove {
  dir: "in" | "out";
  srNo: number | null;
  huids: string[]; // the pieces' HUIDs (blank ones left out)
  weight: number; // grams
  pieces: number;
}

/** One movement. `day` is a local yyyy-mm-dd; null = undated (opening stock). */
export interface TallyEvent {
  day: string | null;
  plusWeight: number;
  minusWeight: number;
  plusQty: number;
  minusQty: number;
  /** Fine (pure-gold) grams in / out: weight × purity / 100 (0 when purity is unknown). */
  plusFine?: number;
  minusFine?: number;
  move?: TallyMove;
}

export interface TallyRow {
  day: string; // yyyy-mm-dd
  plus: number; // grams purchased that day
  minus: number; // grams sold that day
  openWeight: number;
  closeWeight: number;
  openQty: number;
  closeQty: number;
  openFine: number;
  closeFine: number;
  moves: TallyMove[]; // purchases first, then sales
}

export interface Tally {
  /** Stock with no purchase/sale date, counted as present before the first row. */
  opening: { weight: number; qty: number; fine: number };
  rows: TallyRow[]; // oldest first
  closing: { weight: number; qty: number; fine: number };
}

/** Round to 3 decimals so float dust never shows up as 0.30000000004 g. */
const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function buildTally(events: TallyEvent[]): Tally {
  let weight = 0;
  let qty = 0;
  let fine = 0;
  const byDay = new Map<
    string,
    { pw: number; mw: number; pq: number; mq: number; pf: number; mf: number; moves: TallyMove[] }
  >();

  for (const e of events) {
    if (e.day === null) {
      weight += e.plusWeight - e.minusWeight;
      qty += e.plusQty - e.minusQty;
      fine += (e.plusFine ?? 0) - (e.minusFine ?? 0);
      continue;
    }
    const d = byDay.get(e.day) ?? { pw: 0, mw: 0, pq: 0, mq: 0, pf: 0, mf: 0, moves: [] };
    if (e.move) d.moves.push(e.move);
    d.pw += e.plusWeight;
    d.mw += e.minusWeight;
    d.pq += e.plusQty;
    d.mq += e.minusQty;
    d.pf += e.plusFine ?? 0;
    d.mf += e.minusFine ?? 0;
    byDay.set(e.day, d);
  }

  const opening = { weight: r3(weight), qty, fine: r3(fine) };
  const rows: TallyRow[] = [];
  for (const day of [...byDay.keys()].sort()) {
    const d = byDay.get(day)!;
    // A day with nothing bought or sold is not logged.
    if (d.pw === 0 && d.mw === 0 && d.pq === 0 && d.mq === 0) continue;
    const openWeight = r3(weight);
    const openQty = qty;
    const openFine = r3(fine);
    weight = r3(weight + d.pw - d.mw);
    qty = qty + d.pq - d.mq;
    fine = r3(fine + d.pf - d.mf);
    rows.push({
      day,
      plus: r3(d.pw),
      minus: r3(d.mw),
      openWeight,
      closeWeight: weight,
      openQty,
      closeQty: qty,
      openFine,
      closeFine: fine,
      moves: [...d.moves.filter((m) => m.dir === "in"), ...d.moves.filter((m) => m.dir === "out")],
    });
  }

  return { opening, rows, closing: { weight: r3(weight), qty, fine: r3(fine) } };
}

/** Local-time yyyy-mm-dd of a date (dates are stored at local noon). */
export function dayKey(d: Date | null): string | null {
  if (!d) return null;
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
