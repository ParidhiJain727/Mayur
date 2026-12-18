import { loanMonthInfo } from "@/lib/format";

// Vyapari interest can be collected per period: half-monthly (2 periods a
// month, the default), one-third monthly (3) or monthly (1). Periods split each
// LOAN month (5 Nov → 4 Dec) evenly by days, so they line up with the normal
// monthly count and different choices can be mixed on one collateral:
//   half-monthly:  5 Nov – 19 Nov, 20 Nov – 4 Dec
//   one-third:     5 Nov – 14 Nov, 15 Nov – 24 Nov, 25 Nov – 4 Dec
// Interest for n periods = outstanding × rate (% per month) × n ÷ periods-per-month.
// Coverage is kept in sixths of a month internally (exact for 1, 2 and 3).

export type PeriodsPerMonth = 1 | 2 | 3;
export const PERIOD_CHOICES: PeriodsPerMonth[] = [2, 3, 1];

export function isPeriodsPerMonth(n: unknown): n is PeriodsPerMonth {
  return n === 1 || n === 2 || n === 3;
}

interface CoverageTxn {
  months: number | null;
  periods?: number | null;
  periodsPerMonth?: number | null;
}

/** Loan months an interest payment covers (half / third periods count as ½ / ⅓). */
export function monthsCovered(t: CoverageTxn): number {
  if (t.periodsPerMonth && t.periodsPerMonth > 1) return (t.periods ?? 0) / t.periodsPerMonth;
  return t.months ?? 0;
}

/** Sum of months covered, rounded to the nearest sixth (no float drift). */
export function sumMonthsCovered(txns: CoverageTxn[]): number {
  const sixths = txns.reduce((s, t) => s + Math.round(monthsCovered(t) * 6), 0);
  return sixths / 6;
}

const dayNo = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

/**
 * The running period (inclusive, like the running loan month) as of `asOf`:
 * its number counted from borrowing, plus its first and last day.
 */
export function runningPeriod(
  borrowingDate: Date | string,
  perMonth: PeriodsPerMonth,
  asOf: Date | string = new Date()
): { count: number; start: Date; end: Date } {
  const info = loanMonthInfo(borrowingDate, asOf);
  if (perMonth === 1) return { count: info.month, start: info.start, end: info.end };
  const a = typeof asOf === "string" ? new Date(asOf) : asOf;
  const len = dayNo(info.end) - dayNo(info.start) + 1; // days in this loan month
  const into = Math.max(0, dayNo(a) - dayNo(info.start)); // 0-based day within it
  const sub = Math.min(perMonth - 1, Math.floor((into * perMonth) / len)); // 0-based period
  // Period k covers days [floor(k·len/p), floor((k+1)·len/p) − 1] of the month.
  const from = Math.floor((sub * len) / perMonth);
  const to = Math.floor(((sub + 1) * len) / perMonth) - 1;
  const at = (n: number) => new Date(info.start.getFullYear(), info.start.getMonth(), info.start.getDate() + n);
  return { count: (info.month - 1) * perMonth + sub + 1, start: at(from), end: at(to) };
}

/**
 * Periods still unpaid as of `asOf`, in the chosen unit: running periods minus
 * what's covered (rounded up, so a mixed leftover can still be cleared).
 */
export function outstandingPeriods(
  borrowingDate: Date | string,
  perMonth: PeriodsPerMonth,
  monthsPaid: number,
  asOf: Date | string = new Date()
): number {
  const runSixths = runningPeriod(borrowingDate, perMonth, asOf).count * (6 / perMonth);
  const left = runSixths - Math.round(monthsPaid * 6);
  return left <= 0 ? 0 : Math.ceil(left / (6 / perMonth));
}

const FRACTIONS: Record<number, string> = { 1: "⅙", 2: "⅓", 3: "½", 4: "⅔", 5: "⅚" };

/** Months as text with ½ / ⅓ / ⅔ … for part-months: 2, 1½, ⅓, −½. */
export function formatMonths(n: number): string {
  const sixths = Math.round(n * 6);
  const sign = sixths < 0 ? "−" : "";
  const abs = Math.abs(sixths);
  const whole = Math.floor(abs / 6);
  const frac = FRACTIONS[abs % 6] ?? "";
  if (!frac) return `${sign}${whole}`;
  return `${sign}${whole > 0 ? whole : ""}${frac}`;
}
