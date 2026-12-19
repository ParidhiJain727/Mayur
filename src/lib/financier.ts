// Financier interest: every forwarded item (Sr No.) is its own loan with the
// financier. Its rate is % per YEAR (365 days) and interest runs per day:
//   interest = outstanding principal × rate% × days ÷ 365
// Days are counted inclusively — the borrowing day itself is day 1, so
// interest is due from the first day, up to and including today.
// "Due days" = days counted − days already covered by interest paid.

/**
 * Interest days of a financier loan from borrowing up to `to`, both days
 * included (borrowed today → 1 day). 0 only if `to` is before borrowing.
 */
export function interestDays(borrowedOn: Date | string, to: Date | string): number {
  const a = new Date(borrowedOn);
  const b = new Date(to);
  const d0 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const d1 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.max(0, Math.round((d1 - d0) / 86_400_000) + 1);
}

/** Weights and pure-metal ("fine") grams of a set of collaterals. */
export interface Holdings {
  goldWeight: number;
  silverWeight: number;
  goldFine: number; // gold weight x purity% over pieces that have both
  silverFine: number;
  goldCovered: number; // gold grams that have a purity entered
  silverCovered: number;
}

export const emptyHoldings = (): Holdings => ({
  goldWeight: 0,
  silverWeight: 0,
  goldFine: 0,
  silverFine: 0,
  goldCovered: 0,
  silverCovered: 0,
});

export function sumHoldings(rows: Holdings[]): Holdings {
  return rows.reduce((a, r) => {
    a.goldWeight += r.goldWeight;
    a.silverWeight += r.silverWeight;
    a.goldFine += r.goldFine;
    a.silverFine += r.silverFine;
    a.goldCovered += r.goldCovered;
    a.silverCovered += r.silverCovered;
    return a;
  }, emptyHoldings());
}

/** Average purity % of the pieces that have one, or null if none do. */
export function avgPurity(fine: number, covered: number): number | null {
  return covered > 0 ? (fine / covered) * 100 : null;
}

/** True when some of the grams have no purity entered (fine is then understated). */
export function isPartial(weight: number, covered: number): boolean {
  return weight > 0 && covered < weight - 0.0005;
}

/** Interest for `days` days on `principal` at `ratePa`% per year (365-day year). */
export function dailyInterest(principal: number, ratePa: number, days: number): number {
  return (principal * ratePa * days) / 36500;
}
