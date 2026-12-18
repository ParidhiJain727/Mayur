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

/** Interest for `days` days on `principal` at `ratePa`% per year (365-day year). */
export function dailyInterest(principal: number, ratePa: number, days: number): number {
  return (principal * ratePa * days) / 36500;
}
