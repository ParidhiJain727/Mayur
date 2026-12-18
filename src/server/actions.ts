"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { nextIdentifier, nextNumberIdentifier } from "@/lib/identifier";
import { loanMonthInfo } from "@/lib/format";
import { isPeriodsPerMonth, outstandingPeriods, runningPeriod, sumMonthsCovered } from "@/lib/interestPeriods";

export interface LoanItemInput {
  metal: "GOLD" | "SILVER";
  type: string;
  weight?: number | null;
  purity?: number | null; // purity % (75, 84, 91.6, 99.5 or a custom value)
  quantity: number;
  note?: string;
}

export interface CreateLoanInput {
  customerId?: string | null;
  customerName: string;
  phone?: string;
  address?: string;
  birthDate?: string; // yyyy-mm-dd (optional)
  anniversaryDate?: string; // yyyy-mm-dd (optional)
  identifier?: string;
  borrowingDate: string; // yyyy-mm-dd
  amountLended: number;
  interestRate?: number | null; // rate of interest (%)
  goldWeight: number;
  silverWeight: number;
  note?: string;
  items: LoanItemInput[];
  /** Vyapari girvi: a new customer is marked as a vyapari and collateral ids are numbers (1, 2, 3 …). */
  vyapari?: boolean;
  /** Optional KYC captured at Money Out; any of the three may be left out. */
  proof?: {
    idProofPhoto?: string | null; // JPEG data URL
    customerPhoto?: string | null; // JPEG data URL
    signature?: string | null; // PNG data URL
  } | null;
}

/** Downscaled photos are ~50–150 KB; reject anything far larger or not an image. */
const MAX_PROOF_CHARS = 1_500_000;
function proofImage(v: string | null | undefined): string | null | "invalid" {
  if (!v) return null;
  if (typeof v !== "string" || !v.startsWith("data:image/") || v.length > MAX_PROOF_CHARS) {
    return "invalid";
  }
  return v;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

/** Parse a yyyy-mm-dd string into a Date at local noon (avoids TZ day-shift). */
function parseDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

export async function createLoan(
  input: CreateLoanInput
): Promise<ActionResult<{ customerId: string; collateralId: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const name = input.customerName?.trim();
  if (!name) return { ok: false, error: "mo.errCustomer" };

  const amount = Number(input.amountLended);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "mo.errAmount" };
  }

  let interestRate: number | null = null;
  if (input.interestRate !== null && input.interestRate !== undefined) {
    interestRate = Number(input.interestRate);
    if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100) {
      return { ok: false, error: "mo.errInterestRate" };
    }
  }

  const idProofPhoto = proofImage(input.proof?.idProofPhoto);
  const customerPhoto = proofImage(input.proof?.customerPhoto);
  const signature = proofImage(input.proof?.signature);
  if (idProofPhoto === "invalid" || customerPhoto === "invalid" || signature === "invalid") {
    return { ok: false, error: "mo.errProof" };
  }
  const hasProof = !!(idProofPhoto || customerPhoto || signature);

  const items = (input.items || []).filter((it) => it.type);
  for (const it of items) {
    if (it.purity === null || it.purity === undefined) continue;
    const p = Number(it.purity);
    if (!Number.isFinite(p) || p <= 0 || p > 100) {
      return { ok: false, error: "mo.errPurity" };
    }
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Resolve or create the customer.
      let customerId = input.customerId ?? null;
      // Vyapari customers number their collaterals; an existing customer keeps
      // whichever kind they already are.
      let isVyapari = !!input.vyapari;
      if (customerId) {
        const existing = await tx.customer.findUnique({ where: { id: customerId } });
        if (!existing) customerId = null;
        else isVyapari = existing.isVyapari;
      }
      if (!customerId) {
        const created = await tx.customer.create({
          data: {
            isVyapari,
            name,
            phone: input.phone?.trim() || null,
            address: input.address?.trim() || null,
            birthDate: input.birthDate ? parseDate(input.birthDate) : null,
            anniversaryDate: input.anniversaryDate ? parseDate(input.anniversaryDate) : null,
          },
        });
        customerId = created.id;
      } else if (
        input.phone ||
        input.address ||
        input.birthDate ||
        input.anniversaryDate
      ) {
        // fill in contact details / dates if newly provided
        await tx.customer.update({
          where: { id: customerId },
          data: {
            phone: input.phone?.trim() || undefined,
            address: input.address?.trim() || undefined,
            birthDate: input.birthDate ? parseDate(input.birthDate) : undefined,
            anniversaryDate: input.anniversaryDate
              ? parseDate(input.anniversaryDate)
              : undefined,
          },
        });
      }

      // Determine identifier.
      const existingCols = await tx.collateral.findMany({
        where: { customerId },
        select: { identifier: true },
      });
      const used = existingCols.map((c) => c.identifier);
      let identifier = input.identifier?.trim().toLowerCase();
      if (!identifier) {
        identifier = isVyapari ? nextNumberIdentifier(used) : nextIdentifier(used);
      } else if (isVyapari && !/^[1-9]\d*$/.test(identifier)) {
        throw new Error("identifier-not-number");
      } else if (used.map((u) => u.toLowerCase()).includes(identifier)) {
        throw new Error("identifier-taken");
      }

      const collateral = await tx.collateral.create({
        data: {
          customerId,
          identifier,
          amountLended: amount,
          interestRate,
          goldWeight: Number(input.goldWeight) || 0,
          silverWeight: Number(input.silverWeight) || 0,
          borrowingDate: parseDate(input.borrowingDate),
          note: input.note?.trim() || null,
          items: {
            create: items.map((it) => ({
              metal: it.metal,
              type: it.type,
              weight:
                it.weight === null || it.weight === undefined || it.weight === 0
                  ? null
                  : Number(it.weight),
              purity:
                it.purity === null || it.purity === undefined ? null : Number(it.purity),
              quantity: Math.max(1, Number(it.quantity) || 1),
              note: it.note?.trim() || null,
            })),
          },
          ...(hasProof
            ? {
                proof: {
                  create: { idProofPhoto, customerPhoto, signature, createdBy: session.username },
                },
              }
            : {}),
        },
      });

      return { customerId, collateralId: collateral.id };
    });

    revalidatePath("/");
    revalidatePath("/customers");
    revalidatePath(`/customers/${result.customerId}`);
    return { ok: true, data: result };
  } catch (e) {
    if (e instanceof Error && e.message === "identifier-taken") {
      return { ok: false, error: "identifier-taken" };
    }
    if (e instanceof Error && e.message === "identifier-not-number") {
      return { ok: false, error: "mo.errIdNumber" };
    }
    console.error("createLoan failed:", e);
    return { ok: false, error: "mo.errSave" };
  }
}

export interface RecordPaymentInput {
  collateralId: string;
  type: "INTEREST" | "MUDDAL";
  hardCash: number; // physical cash received
  eMoney: number; // received via e-money (UPI/bank) rather than cash
  date: string; // yyyy-mm-dd
  note?: string;
  // INTEREST only: loan months this payment covers (1 … total months) and the
  // rate (% per month) used. Stored on the transaction; never changes the
  // collateral's originally agreed rate.
  months?: number | null;
  interestRate?: number | null;
  // Vyapari girvi: interest by period — 2 = half-monthly, 3 = one-third
  // monthly, 1 = monthly — and how many periods (INTEREST). For MUDDAL it sets
  // which period count must be fully paid first.
  periodsPerMonth?: number | null;
  periods?: number | null;
}

export async function recordPayment(
  input: RecordPaymentInput
): Promise<ActionResult<{ customerId: string; collateralId: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const hardCash = Number(input.hardCash) || 0;
  const eMoney = Number(input.eMoney) || 0;
  const amount = hardCash + eMoney;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoney < 0) {
    return { ok: false, error: "mo.errAmount" };
  }

  const collateral = await prisma.collateral.findUnique({
    where: { id: input.collateralId },
    select: { id: true, customerId: true, borrowingDate: true },
  });
  if (!collateral) return { ok: false, error: "not-found" };

  const perMonth = input.periodsPerMonth ?? null;
  if (perMonth !== null && !isPeriodsPerMonth(perMonth)) return { ok: false, error: "mo.errSave" };

  let months: number | null = null;
  let periods: number | null = null;
  let interestRate: number | null = null;
  if (input.type === "INTEREST" && perMonth !== null) {
    // Vyapari: 1 … periods run so far (half / third / whole months).
    periods = Number(input.periods);
    const total = runningPeriod(collateral.borrowingDate, perMonth).count;
    if (!Number.isInteger(periods) || periods < 1 || periods > total) {
      return { ok: false, error: "vgi.errPeriods" };
    }
    if (perMonth === 1) months = periods;
    if (input.interestRate !== null && input.interestRate !== undefined) {
      interestRate = Number(input.interestRate);
      if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100) {
        return { ok: false, error: "mo.errInterestRate" };
      }
    }
  } else if (input.type === "INTEREST") {
    if (input.months !== null && input.months !== undefined) {
      months = Number(input.months);
      const totalMonths = loanMonthInfo(collateral.borrowingDate).month;
      if (!Number.isInteger(months) || months < 1 || months > totalMonths) {
        return { ok: false, error: "mi.errMonths" };
      }
    }
    if (input.interestRate !== null && input.interestRate !== undefined) {
      interestRate = Number(input.interestRate);
      if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100) {
        return { ok: false, error: "mo.errInterestRate" };
      }
    }
  } else if (input.type === "MUDDAL") {
    // Muddal (principal) is only accepted once all interest months are paid,
    // i.e. outstanding months = total months - months paid is not above 0.
    // Half / third-monthly vyapari payments count as parts of a month.
    const paid = await prisma.transaction.findMany({
      where: { collateralId: collateral.id, type: "INTEREST" },
      select: { months: true, periods: true, periodsPerMonth: true },
    });
    const monthsPaid = sumMonthsCovered(paid);
    const pending =
      perMonth !== null
        ? outstandingPeriods(collateral.borrowingDate, perMonth, monthsPaid)
        : loanMonthInfo(collateral.borrowingDate).month - monthsPaid;
    if (pending > 0) {
      return { ok: false, error: "mi.errMuddalMonths" };
    }
  }

  await prisma.transaction.create({
    data: {
      collateralId: collateral.id,
      type: input.type,
      amount,
      date: parseDate(input.date),
      note: input.note?.trim() || null,
      eMoney,
      months,
      interestRate,
      ...(input.type === "INTEREST" && perMonth !== null ? { periods, periodsPerMonth: perMonth } : {}),
    },
  });

  revalidatePath("/");
  revalidatePath(`/customers/${collateral.customerId}`);
  revalidatePath(`/collateral/${collateral.id}`);
  return { ok: true, data: { customerId: collateral.customerId, collateralId: collateral.id } };
}

export interface RecordAdvanceInput {
  collateralId: string;
  amount: number;
  date: string; // yyyy-mm-dd
  note?: string;
}

/**
 * Advance extra money on an existing collateral (a top-up).
 * Logs a TOPUP transaction AND raises the collateral's principal (amountLended)
 * by the same amount, atomically. Only allowed while the collateral is ACTIVE.
 */
export async function recordAdvance(
  input: RecordAdvanceInput
): Promise<ActionResult<{ customerId: string; collateralId: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "mo.errAmount" };
  }

  const collateral = await prisma.collateral.findUnique({
    where: { id: input.collateralId },
    select: { id: true, customerId: true, status: true },
  });
  if (!collateral) return { ok: false, error: "not-found" };
  if (collateral.status === "SETTLED") {
    return { ok: false, error: "adv.onlyActive" };
  }

  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        collateralId: collateral.id,
        type: "TOPUP",
        amount,
        date: parseDate(input.date),
        note: input.note?.trim() || null,
      },
    }),
    prisma.collateral.update({
      where: { id: collateral.id },
      data: { amountLended: { increment: amount } },
    }),
  ]);

  revalidatePath("/");
  revalidatePath(`/customers/${collateral.customerId}`);
  revalidatePath(`/collateral/${collateral.id}`);
  return { ok: true, data: { customerId: collateral.customerId, collateralId: collateral.id } };
}

export interface SettleInput {
  collateralId: string;
  signatureData: string; // data URL PNG
  settlementPhoto: string; // data URL JPEG: live camera photo of the customer
}

export async function settleCollateral(
  input: SettleInput
): Promise<ActionResult<{ customerId: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  if (!input.signatureData || !input.signatureData.startsWith("data:image")) {
    return { ok: false, error: "settle.needSignature" };
  }
  // Photo is downscaled client-side (~100 KB); cap it well under the 1 MB
  // server-action body limit so a bad payload can't bloat the row.
  if (
    !input.settlementPhoto ||
    !input.settlementPhoto.startsWith("data:image/") ||
    input.settlementPhoto.length > 900_000
  ) {
    return { ok: false, error: "settle.needPhoto" };
  }

  const collateral = await prisma.collateral.findUnique({
    where: { id: input.collateralId },
    select: { id: true, customerId: true, status: true },
  });
  if (!collateral) return { ok: false, error: "not-found" };
  if (collateral.status === "SETTLED") {
    return { ok: false, error: "settle.alreadySettled" };
  }
  // Re-pledged to a financier: it isn't in the vault, so it can't be released.
  const withFinancier = await prisma.financierCollateralMapping.findFirst({
    where: { collateralId: collateral.id, status: "ACTIVE" },
    select: { id: true },
  });
  if (withFinancier) return { ok: false, error: "settle.withFinancier" };

  await prisma.collateral.update({
    where: { id: collateral.id },
    data: {
      status: "SETTLED",
      settledAt: new Date(),
      settledBy: session.name || session.username,
      signatureData: input.signatureData,
      settlementPhoto: input.settlementPhoto,
    },
  });

  revalidatePath("/");
  revalidatePath(`/customers/${collateral.customerId}`);
  revalidatePath(`/collateral/${collateral.id}`);
  return { ok: true, data: { customerId: collateral.customerId } };
}

export interface CreateUshinaInput {
  name: string;
  // OUT (loan given) uses `amount`. IN (repayment) is split into hard cash +
  // e-money; when hardCash/eMoney are provided they take precedence over amount.
  amount?: number;
  hardCash?: number;
  eMoney?: number;
  date: string; // yyyy-mm-dd
  note?: string;
  // OUT = loan given to a partner (money out); IN = partner repaying (money in).
  direction?: "OUT" | "IN";
}

/**
 * Record an "Ushina": an interest-free temporary loan to a trusted business
 * partner. Standalone — no customer account or collateral involved.
 * `direction` decides whether it counts as money out (loan given) or money in
 * (partner repaying).
 */
export async function createUshina(
  input: CreateUshinaInput
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const name = input.name?.trim();
  if (!name) return { ok: false, error: "ushina.errName" };

  const isIn = input.direction === "IN";
  // An IN repayment splits into hard cash + e-money; OUT (loan given) is a plain amount.
  const hardCash = Number(input.hardCash) || 0;
  const eMoneyIn = Number(input.eMoney) || 0;
  const amount = isIn ? hardCash + eMoneyIn : Number(input.amount) || 0;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoneyIn < 0) {
    return { ok: false, error: "mo.errAmount" };
  }

  const created = await prisma.ushina.create({
    data: {
      name,
      amount,
      date: parseDate(input.date),
      direction: isIn ? "IN" : "OUT",
      // e-money only applies to a money-in repayment; OUT loans are pure money-out.
      eMoney: isIn ? eMoneyIn : 0,
      note: input.note?.trim() || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/ushina");
  return { ok: true, data: { id: created.id } };
}

export interface MiscTransactionInput {
  direction: "IN" | "OUT";
  amount: number;
  note?: string;
  date?: string; // yyyy-mm-dd; defaults to today
}

/**
 * Record a one-off miscellaneous cash movement straight on the dashboard. Not
 * tied to any customer, collateral, sale or ushina — just an amount, an optional
 * note and a date. Shows as a plain money-in (IN) or money-out (OUT) row and is
 * deliberately not linked to any profile.
 */
export async function recordMiscTransaction(
  input: MiscTransactionInput
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "mo.errAmount" };
  }
  const direction = input.direction === "OUT" ? "OUT" : "IN";

  const created = await prisma.miscTransaction.create({
    data: {
      direction,
      amount,
      date: input.date ? parseDate(input.date) : new Date(),
      note: input.note?.trim() || null,
      createdBy: session.username,
    },
  });

  revalidatePath("/");
  return { ok: true, data: { id: created.id } };
}
