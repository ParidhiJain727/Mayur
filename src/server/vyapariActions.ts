"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

/** Only an admin or the vyapari manager may touch the dealer diary. */
async function requireVyapariAccess() {
  const session = await getSession("vyapari");
  if (!session) return null;
  if (session.role !== "admin" && session.role !== "vyapari") return null;
  return session;
}

/** Parse a yyyy-mm-dd string into a Date at local noon (avoids TZ day-shift). */
function parseDate(value?: string): Date {
  if (!value) return new Date();
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Find a dealer by case-insensitive name, creating one if none exists. */
async function resolveDealer(name: string) {
  const existing = await prisma.dealer.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  return existing ?? prisma.dealer.create({ data: { name } });
}

export interface StockPurchaseInput {
  dealerName: string;
  date?: string; // yyyy-mm-dd; defaults to today
  amount?: number | null; // ₹ — mutually exclusive with fineGold
  fineGold?: number | null; // grams — mutually exclusive with amount
  note?: string;
}

/**
 * Record a stock purchase against a dealer (Vyapari). Exactly one of `amount`
 * (₹) or `fineGold` (grams) must be provided. The dealer is resolved by name
 * (case-insensitive) or created if new; the entry lands in that dealer's diary
 * as an IN entry. Not visible anywhere in the CRM — only in the Vyapari Diary.
 */
export async function recordStockPurchase(
  input: StockPurchaseInput
): Promise<ActionResult<{ dealerId: string }>> {
  const session = await requireVyapariAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const name = input.dealerName?.trim();
  if (!name) return { ok: false, error: "vyapari.errDealer" };

  const amount = input.amount != null && input.amount !== 0 ? Number(input.amount) : null;
  const fineGold =
    input.fineGold != null && input.fineGold !== 0 ? Number(input.fineGold) : null;

  // Strictly exactly one of the two must be filled.
  const hasAmount = amount != null && Number.isFinite(amount) && amount > 0;
  const hasFine = fineGold != null && Number.isFinite(fineGold) && fineGold > 0;
  if (hasAmount === hasFine) {
    // Both filled or neither filled.
    return { ok: false, error: "vyapari.errOneOnly" };
  }

  const dealer = await resolveDealer(name);

  await prisma.vyapariEntry.create({
    data: {
      dealerId: dealer.id,
      direction: "IN",
      amount: hasAmount ? amount : null,
      fineGold: hasFine ? fineGold : null,
      note: input.note?.trim() || null,
      date: parseDate(input.date),
      createdBy: session.username,
    },
  });

  revalidatePath("/vyapari/diary");
  revalidatePath(`/vyapari/diary/${dealer.id}`);
  return { ok: true, data: { dealerId: dealer.id } };
}

export interface VyapariPaymentInput {
  dealerName: string;
  date?: string; // yyyy-mm-dd; defaults to today
  amount?: number | null; // ₹ paid to the dealer
  fineGold?: number | null; // grams of fine gold given to the dealer
  note?: string;
}

/**
 * Record a payment made to a dealer (Vyapari). Unlike a stock purchase, both
 * `amount` and `fineGold` may be given; at least one is required. Lands as an
 * OUT entry in the dealer's diary (right column). If an `amount` is present it
 * also surfaces as a money-out row on the CRM dashboard. In the diary the row is
 * highlighted by fine gold when present, otherwise by amount.
 */
export async function recordVyapariPayment(
  input: VyapariPaymentInput
): Promise<ActionResult<{ dealerId: string }>> {
  const session = await requireVyapariAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const name = input.dealerName?.trim();
  if (!name) return { ok: false, error: "vyapari.errDealer" };

  const amount = input.amount != null && input.amount !== 0 ? Number(input.amount) : null;
  const fineGold =
    input.fineGold != null && input.fineGold !== 0 ? Number(input.fineGold) : null;
  const hasAmount = amount != null && Number.isFinite(amount) && amount > 0;
  const hasFine = fineGold != null && Number.isFinite(fineGold) && fineGold > 0;
  if (!hasAmount && !hasFine) {
    return { ok: false, error: "vyapari.errPayAtLeastOne" };
  }

  const dealer = await resolveDealer(name);

  await prisma.vyapariEntry.create({
    data: {
      dealerId: dealer.id,
      direction: "OUT",
      amount: hasAmount ? amount : null,
      fineGold: hasFine ? fineGold : null,
      note: input.note?.trim() || null,
      date: parseDate(input.date),
      createdBy: session.username,
    },
  });

  // "/" — the payment's ₹ amount shows in the dashboard money-out column.
  revalidatePath("/");
  revalidatePath("/vyapari/diary");
  revalidatePath(`/vyapari/diary/${dealer.id}`);
  return { ok: true, data: { dealerId: dealer.id } };
}
