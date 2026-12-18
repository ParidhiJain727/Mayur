import type { Prisma } from "@prisma/client";

type DecimalLike = Prisma.Decimal | number | string | null | undefined;

/** Convert a Prisma Decimal (or number/string) to a plain JS number. */
export function toNumber(value: DecimalLike): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return parseFloat(value) || 0;
  // Prisma.Decimal
  return Number(value.toString());
}

/** Indian-formatted rupee amount, e.g. ₹1,23,456.00 */
export function formatINR(value: DecimalLike, opts?: { compact?: boolean }): string {
  const n = toNumber(value);
  if (opts?.compact) {
    // Lakh / Crore short form used across the dashboard.
    const abs = Math.abs(n);
    if (abs >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2)} Cr`;
    if (abs >= 1_00_000) return `₹${(n / 1_00_000).toFixed(2)} L`;
    if (abs >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

/** Plain grouped number (no currency), e.g. 1,23,456 */
export function formatNumber(value: DecimalLike, fractionDigits = 0): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toNumber(value));
}

/** Grams with up to 3 decimals, trimmed. */
export function formatWeight(value: DecimalLike): string {
  const n = toNumber(value);
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(n)} g`;
}

/** Indian date format dd-mm-yyyy. */
export function formatDateIN(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/** yyyy-mm-dd for <input type="date"> value, using local time. */
export function toDateInputValue(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Today's date as yyyy-mm-dd (local). */
export function todayInputValue(): string {
  return toDateInputValue(new Date());
}

/** Add whole months to a date, clamping to the last day of the target month (31 Jan + 1 → 28/29 Feb). */
function addMonthsClamped(date: Date, months: number): Date {
  const y = date.getFullYear();
  const m = date.getMonth() + months;
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(date.getDate(), lastDay));
}

/**
 * Which loan month is currently running. Month 1 runs from the borrowing date
 * to the day before the same date next month (5 Nov → 4 Dec); month 2 starts on
 * 5 Dec, and so on. `asOf` defaults to today; for a settled loan pass the
 * settlement date so the count freezes there. Returns the running month number
 * plus its start and end dates (inclusive).
 */
export function loanMonthInfo(
  borrowingDate: Date | string,
  asOf: Date | string = new Date()
): { month: number; start: Date; end: Date } {
  const b = typeof borrowingDate === "string" ? new Date(borrowingDate) : borrowingDate;
  const a = typeof asOf === "string" ? new Date(asOf) : asOf;
  const start0 = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  const today = new Date(a.getFullYear(), a.getMonth(), a.getDate());

  let elapsed = Math.max(
    0,
    (today.getFullYear() - start0.getFullYear()) * 12 + (today.getMonth() - start0.getMonth())
  );
  if (elapsed > 0 && addMonthsClamped(start0, elapsed) > today) elapsed -= 1;

  const start = addMonthsClamped(start0, elapsed);
  const next = addMonthsClamped(start0, elapsed + 1);
  const end = new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
  return { month: elapsed + 1, start, end };
}
