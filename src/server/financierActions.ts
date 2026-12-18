"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { interestDays } from "@/lib/financier";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** yyyy-mm-dd → Date at local noon (avoids a TZ day-shift). */
function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0);
}

function refresh(collateralIds: string[], customerIds: string[]) {
  revalidatePath("/financier");
  revalidatePath("/customers");
  for (const id of new Set(customerIds)) revalidatePath(`/customers/${id}`);
  for (const id of collateralIds) revalidatePath(`/collateral/${id}`);
}

export interface ForwardInput {
  financierName: string;
  date: string; // yyyy-mm-dd: date of borrowing from the financier
  interestRate: number | string; // % per YEAR (365 days), the financier's rate
  // In the order shown — they get the financier's next Sr Nos. Each item's
  // amount is what the financier gave against it (its own loan).
  items: { collateralId: string; amount: number | string }[];
}

/**
 * Forward collaterals to a financier. Each one becomes its own loan with the
 * financier (own principal, daily interest at the yearly rate) under the
 * financier's next Sr No. — one running series per financier, never reused.
 * The collaterals then count as "With Financier" until that item is settled.
 */
export async function forwardToFinancier(input: ForwardInput): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  let financierName = input.financierName?.trim();
  if (!financierName) return { ok: false, error: "fin.errName" };
  const date = parseDate(input.date);
  if (!date) return { ok: false, error: "fin.errDate" };
  const rate = Number(input.interestRate);
  if (input.interestRate === "" || !Number.isFinite(rate) || rate < 0 || rate > 999) {
    return { ok: false, error: "fin.errRate" };
  }
  const items = (input.items ?? []).map((i) => ({ collateralId: i.collateralId, amount: Number(i.amount) }));
  const ids = [...new Set(items.map((i) => i.collateralId))];
  if (ids.length === 0 || ids.length !== items.length) return { ok: false, error: "fin.errNoItems" };
  if (items.some((i) => !Number.isFinite(i.amount) || i.amount <= 0)) return { ok: false, error: "fin.errItemAmount" };
  const total = Math.round(items.reduce((n, i) => n + i.amount, 0) * 100) / 100;

  try {
    const customerIds = await prisma.$transaction(async (tx) => {
      // Same financier regardless of capitals: reuse its saved spelling and series.
      const known = await tx.financierGirviTicket.findFirst({
        where: { financierName: { equals: financierName, mode: "insensitive" } },
        select: { financierName: true },
      });
      if (known) financierName = known.financierName;
      const top = await tx.financierCollateralMapping.aggregate({
        where: { ticket: { financierName: { equals: financierName, mode: "insensitive" } } },
        _max: { financierItemNo: true },
      });
      const firstNo = (top._max.financierItemNo ?? 0) + 1;

      const cols = await tx.collateral.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          status: true,
          customerId: true,
          financierMappings: { where: { status: "ACTIVE" }, select: { id: true } },
        },
      });
      if (cols.length !== ids.length) throw new Error("fin.errItemGone");
      if (cols.some((c) => c.status !== "ACTIVE" || c.financierMappings.length > 0)) {
        throw new Error("fin.errNotInVault");
      }
      await tx.financierGirviTicket.create({
        data: {
          financierName: financierName!,
          date,
          amount: total,
          interestRate: rate,
          createdBy: session.username,
          mappings: {
            create: items.map((it, i) => ({
              collateralId: it.collateralId,
              financierItemNo: firstNo + i,
              principal: Math.round(it.amount * 100) / 100,
            })),
          },
        },
      });
      return cols.map((c) => c.customerId);
    });
    refresh(ids, customerIds);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("fin.")) return { ok: false, error: e.message };
    console.error("forwardToFinancier failed:", e);
    return { ok: false, error: "fin.errGeneric" };
  }
}

/** One financier item with what's been paid on it (for payments / settlement). */
async function loadItem(mappingId: string) {
  return prisma.financierCollateralMapping.findUnique({
    where: { id: mappingId },
    select: {
      id: true,
      status: true,
      principal: true,
      collateralId: true,
      collateral: { select: { customerId: true } },
      ticket: { select: { id: true, date: true } },
      payments: { select: { type: true, amount: true, days: true } },
    },
  });
}

/** Local midnight of a date (for "not before the borrowing day" checks). */
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export interface FinancierPaymentInput {
  mappingId: string; // the item (Sr No.)
  type: "INTEREST" | "MUDDAL";
  hardCash: number | string; // paid in cash
  eMoney: number | string; // paid by UPI / bank
  date: string; // yyyy-mm-dd
  note?: string;
  days?: number | null; // INTEREST: days of interest covered (1 … due days on that date)
  interestRate?: number | string | null; // INTEREST: rate used (% per year)
}

/**
 * Money Out to a financier for one item — the shop's side of a customer's
 * Money In, per day: interest covers 1 … the days due on the payment date;
 * muddal only once no interest day is due, and never more than still owed.
 */
export async function recordFinancierPayment(input: FinancierPaymentInput): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const date = parseDate(input.date);
  if (!date) return { ok: false, error: "fin.errDate" };
  const hardCash = Number(input.hardCash) || 0;
  const eMoney = Number(input.eMoney) || 0;
  const amount = Math.round((hardCash + eMoney) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoney < 0) {
    return { ok: false, error: "fin.errAmount" };
  }

  const item = await loadItem(input.mappingId);
  if (!item) return { ok: false, error: "fin.errGeneric" };
  if (item.status !== "ACTIVE") return { ok: false, error: "fin.errAlreadySettled" };
  if (date < dayStart(item.ticket.date)) return { ok: false, error: "fin.errPayBefore" };

  const daysPaid = item.payments.filter((p) => p.type === "INTEREST").reduce((n, p) => n + (p.days ?? 0), 0);
  const muddalPaid = item.payments.filter((p) => p.type === "MUDDAL").reduce((n, p) => n + Number(p.amount), 0);
  const dueDays = Math.max(0, interestDays(item.ticket.date, date) - daysPaid);

  let days: number | null = null;
  let interestRate: number | null = null;
  if (input.type === "INTEREST") {
    days = Number(input.days);
    if (!Number.isInteger(days) || days < 1 || days > dueDays) return { ok: false, error: "fin.errDays" };
    if (input.interestRate !== null && input.interestRate !== undefined && input.interestRate !== "") {
      interestRate = Number(input.interestRate);
      if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 999) {
        return { ok: false, error: "fin.errRate" };
      }
    }
  } else if (input.type === "MUDDAL") {
    if (dueDays > 0) return { ok: false, error: "fin.errMuddalDays" };
    if (amount > Number(item.principal) - muddalPaid + 0.009) return { ok: false, error: "fin.errMuddalOver" };
  } else {
    return { ok: false, error: "fin.errGeneric" };
  }

  await prisma.financierPayment.create({
    data: {
      mappingId: item.id,
      type: input.type,
      amount,
      hardCash,
      eMoney,
      days,
      interestRate,
      date,
      note: input.note?.trim() || null,
      createdBy: session.username,
    },
  });
  revalidatePath("/financier");
  return { ok: true };
}

export interface SettleItemInput {
  mappingId: string; // the item (Sr No.)
  date: string; // yyyy-mm-dd: settlement date
}

/**
 * Settle one item with the financier: it returns to "In Vault" at once (the
 * lock is simply "an active item"). When every item of its ticket is settled,
 * the ticket closes too, with the principal and interest paid on its items.
 */
export async function settleFinancierItem(input: SettleItemInput): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const date = parseDate(input.date);
  if (!date) return { ok: false, error: "fin.errDate" };
  const item = await loadItem(input.mappingId);
  if (!item) return { ok: false, error: "fin.errGeneric" };
  if (item.status !== "ACTIVE") return { ok: false, error: "fin.errAlreadySettled" };
  if (date < dayStart(item.ticket.date)) return { ok: false, error: "fin.errSettleBefore" };

  await prisma.$transaction(async (tx) => {
    await tx.financierCollateralMapping.update({
      where: { id: item.id },
      data: { status: "SETTLED", settledAt: date },
    });
    const open = await tx.financierCollateralMapping.count({
      where: { ticketId: item.ticket.id, status: "ACTIVE" },
    });
    if (open === 0) {
      const paid = await tx.financierPayment.groupBy({
        by: ["type"],
        where: { mapping: { ticketId: item.ticket.id } },
        _sum: { amount: true },
      });
      const sum = (type: string) => Number(paid.find((p) => p.type === type)?._sum.amount ?? 0);
      await tx.financierGirviTicket.update({
        where: { id: item.ticket.id },
        data: { status: "SETTLED", settledAt: date, principalPaid: sum("MUDDAL"), interestPaid: sum("INTEREST") },
      });
    }
  });
  refresh([item.collateralId], [item.collateral.customerId]);
  return { ok: true };
}
