"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { GOLD_TYPES } from "@/lib/jewellery";
import { nextIdentifier } from "@/lib/identifier";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string };

const GOLD_KEYS = new Set(GOLD_TYPES.map((t) => t.key));

/** Only an admin or the stock manager may touch inventory. */
async function requireStockAccess() {
  const session = await getSession("stock");
  if (!session) return null;
  if (session.role !== "admin" && session.role !== "stock") return null;
  return session;
}

export interface GoldStockInput {
  type: string; // GOLD_TYPES key
  quantity: number; // pieces to add
  note?: string;
}

/** Stock up gold: add a count of pieces for an ornament type. */
export async function stockUpGold(input: GoldStockInput): Promise<ActionResult> {
  const session = await requireStockAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const type = (input.type ?? "").trim();
  if (!GOLD_KEYS.has(type)) return { ok: false, error: "stock.errType" };

  const quantity = Math.trunc(Number(input.quantity));
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, error: "stock.errQty" };
  }

  await prisma.goldStockEntry.create({
    data: {
      type,
      quantity,
      note: input.note?.trim() || null,
      createdBy: session.username,
    },
  });

  revalidatePath("/stock");
  return { ok: true };
}

export interface SilverStockInput {
  boxNumber: number; // 1–100
  weight: number; // grams to add
  note?: string;
}

/** Stock up silver: add grams to a numbered box (accumulates into its total). */
export async function stockUpSilver(
  input: SilverStockInput
): Promise<ActionResult> {
  const session = await requireStockAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const boxNumber = Math.trunc(Number(input.boxNumber));
  if (!Number.isFinite(boxNumber) || boxNumber < 1 || boxNumber > 100) {
    return { ok: false, error: "stock.errBox" };
  }

  const weight = Number(input.weight);
  if (!Number.isFinite(weight) || weight <= 0) {
    return { ok: false, error: "stock.errWeight" };
  }

  await prisma.silverStockEntry.create({
    data: {
      boxNumber,
      weight,
      note: input.note?.trim() || null,
      createdBy: session.username,
    },
  });

  revalidatePath("/stock");
  return { ok: true };
}

/** Net pieces of a gold type currently in stock (stocked − sold − udhari sold). */
async function goldAvailable(type: string): Promise<number> {
  const [stocked, sold, udhariSold] = await Promise.all([
    prisma.goldStockEntry.aggregate({ where: { type }, _sum: { quantity: true } }),
    prisma.sale.aggregate({ where: { metal: "GOLD", type }, _sum: { quantity: true } }),
    prisma.udhariSale.aggregate({
      where: { metal: "GOLD", type },
      _sum: { quantity: true },
    }),
  ]);
  return (
    (stocked._sum.quantity ?? 0) -
    (sold._sum.quantity ?? 0) -
    (udhariSold._sum.quantity ?? 0)
  );
}

/** Net grams of silver currently in a box (stocked − sold − udhari sold). */
async function silverAvailable(boxNumber: number): Promise<number> {
  const [stocked, sold, udhariSold] = await Promise.all([
    prisma.silverStockEntry.aggregate({ where: { boxNumber }, _sum: { weight: true } }),
    prisma.sale.aggregate({
      where: { metal: "SILVER", boxNumber },
      _sum: { weight: true },
    }),
    prisma.udhariSale.aggregate({
      where: { metal: "SILVER", boxNumber },
      _sum: { weight: true },
    }),
  ]);
  return (
    Number(stocked._sum.weight ?? 0) -
    Number(sold._sum.weight ?? 0) -
    Number(udhariSold._sum.weight ?? 0)
  );
}

export interface SellInput {
  metal: "GOLD" | "SILVER";
  hardCash: number; // physical cash received
  eMoney: number; // portion paid as e-money (UPI/bank) rather than cash
  // Gold:
  type?: string;
  quantity?: number;
  // Silver:
  boxNumber?: number;
  weight?: number;
}

/**
 * Sell stocked jewellery: deducts from stock (as a Sale row that nets against
 * the stock totals) and logs the amount as money-in on the mortgage dashboard.
 */
export async function sellProduct(input: SellInput): Promise<ActionResult> {
  const session = await requireStockAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const hardCash = Number(input.hardCash) || 0;
  const eMoney = Number(input.eMoney) || 0;
  const amount = hardCash + eMoney;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoney < 0) {
    return { ok: false, error: "stock.errAmount" };
  }

  if (input.metal === "GOLD") {
    const type = (input.type ?? "").trim();
    if (!GOLD_KEYS.has(type)) return { ok: false, error: "stock.errType" };

    const quantity = Math.trunc(Number(input.quantity));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, error: "stock.errQty" };
    }
    if (quantity > (await goldAvailable(type))) {
      return { ok: false, error: "stock.errNotEnoughGold" };
    }

    await prisma.sale.create({
      data: {
        metal: "GOLD",
        type,
        quantity,
        amount,
        eMoney,
        date: new Date(),
        createdBy: session.username,
      },
    });
  } else if (input.metal === "SILVER") {
    const boxNumber = Math.trunc(Number(input.boxNumber));
    if (!Number.isFinite(boxNumber) || boxNumber < 1 || boxNumber > 100) {
      return { ok: false, error: "stock.errBox" };
    }
    const weight = Number(input.weight);
    if (!Number.isFinite(weight) || weight <= 0) {
      return { ok: false, error: "stock.errWeight" };
    }
    // Allow a tiny epsilon so selling the exact box total isn't blocked by float dust.
    if (weight > (await silverAvailable(boxNumber)) + 1e-6) {
      return { ok: false, error: "stock.errNotEnoughSilver" };
    }

    await prisma.sale.create({
      data: {
        metal: "SILVER",
        boxNumber,
        weight,
        amount,
        eMoney,
        date: new Date(),
        createdBy: session.username,
      },
    });
  } else {
    return { ok: false, error: "stock.errGeneric" };
  }

  // Refresh live stock and the mortgage dashboard money-in panel.
  revalidatePath("/stock");
  revalidatePath("/");
  return { ok: true };
}

/** Parse a yyyy-mm-dd string into a Date at local noon (avoids TZ day-shift). */
function parseDate(value?: string): Date {
  if (!value) return new Date();
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

export interface SellUdhariInput {
  // Customer: pick an existing one (id) or create by name.
  customerId?: string | null;
  customerName: string;
  identifier?: string; // rent id (a, b, c …); auto-assigned if blank
  hardCash: number; // physical cash paid now
  eMoney: number; // UPI/bank portion paid now
  udhari: number; // amount still owed (credit)
  date?: string; // yyyy-mm-dd
  // Gold:
  type?: string;
  quantity?: number;
  // Silver:
  boxNumber?: number;
  weight?: number;
  metal: "GOLD" | "SILVER";
}

/**
 * Record an Udhari (credit) sale of stocked jewellery to a customer. Deducts
 * stock like a normal Sale, but part of the value is owed. The customer is
 * resolved from an existing account or created. `udhari` is the outstanding
 * (pending) amount for that customer.
 */
export async function sellUdhari(input: SellUdhariInput): Promise<ActionResult> {
  const session = await requireStockAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const name = input.customerName?.trim();
  if (!name) return { ok: false, error: "mo.errCustomer" };

  const hardCash = Number(input.hardCash) || 0;
  const eMoney = Number(input.eMoney) || 0;
  const udhari = Number(input.udhari) || 0;
  const total = hardCash + eMoney + udhari;
  if (
    !Number.isFinite(total) ||
    total <= 0 ||
    hardCash < 0 ||
    eMoney < 0 ||
    udhari < 0
  ) {
    return { ok: false, error: "stock.errAmount" };
  }

  // Validate the product & stock availability before touching the customer.
  let goldType = "";
  let goldQty = 0;
  let silverBox = 0;
  let silverWeight = 0;
  if (input.metal === "GOLD") {
    goldType = (input.type ?? "").trim();
    if (!GOLD_KEYS.has(goldType)) return { ok: false, error: "stock.errType" };
    goldQty = Math.trunc(Number(input.quantity));
    if (!Number.isFinite(goldQty) || goldQty <= 0) {
      return { ok: false, error: "stock.errQty" };
    }
    if (goldQty > (await goldAvailable(goldType))) {
      return { ok: false, error: "stock.errNotEnoughGold" };
    }
  } else if (input.metal === "SILVER") {
    silverBox = Math.trunc(Number(input.boxNumber));
    if (!Number.isFinite(silverBox) || silverBox < 1 || silverBox > 100) {
      return { ok: false, error: "stock.errBox" };
    }
    silverWeight = Number(input.weight);
    if (!Number.isFinite(silverWeight) || silverWeight <= 0) {
      return { ok: false, error: "stock.errWeight" };
    }
    if (silverWeight > (await silverAvailable(silverBox)) + 1e-6) {
      return { ok: false, error: "stock.errNotEnoughSilver" };
    }
  } else {
    return { ok: false, error: "stock.errGeneric" };
  }

  try {
    const customerId = await prisma.$transaction(async (tx) => {
      // Resolve or create the customer (may be a mortgage-section customer).
      let cid = input.customerId ?? null;
      if (cid) {
        const existing = await tx.customer.findUnique({ where: { id: cid } });
        if (!existing) cid = null;
      }
      if (!cid) {
        const created = await tx.customer.create({ data: { name } });
        cid = created.id;
      }

      // Rent id: unique per customer among their udhari sales.
      const existingUdhari = await tx.udhariSale.findMany({
        where: { customerId: cid },
        select: { identifier: true },
      });
      const used = existingUdhari.map((u) => u.identifier);
      let identifier = input.identifier?.trim().toLowerCase();
      if (!identifier) {
        identifier = nextIdentifier(used);
      } else if (used.map((u) => u.toLowerCase()).includes(identifier)) {
        throw new Error("identifier-taken");
      }

      await tx.udhariSale.create({
        data: {
          customerId: cid,
          identifier,
          metal: input.metal,
          type: input.metal === "GOLD" ? goldType : null,
          quantity: input.metal === "GOLD" ? goldQty : null,
          boxNumber: input.metal === "SILVER" ? silverBox : null,
          weight: input.metal === "SILVER" ? silverWeight : null,
          hardCash,
          eMoney,
          udhari,
          date: parseDate(input.date),
          createdBy: session.username,
        },
      });

      return cid;
    });

    revalidatePath("/stock");
    revalidatePath("/");
    revalidatePath("/customers");
    revalidatePath(`/customers/${customerId}`);
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && e.message === "identifier-taken") {
      return { ok: false, error: "udhari.errIdTaken" };
    }
    return { ok: false, error: "stock.errGeneric" };
  }
}

export interface SettleUdhariInput {
  udhariSaleId: string;
  signatureData: string; // data URL PNG of the customer's e-signature
}

/**
 * Settle an Udhari sale: the owed amount is collected and the sale released with
 * the customer's signature. Marks settledAt/settledBy/signature; the collected
 * `udhari` then shows as money-in on the settlement day and drops out of the
 * customer's pending total.
 */
export async function settleUdhari(
  input: SettleUdhariInput
): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "stock.errAuth" };

  if (!input.signatureData || !input.signatureData.startsWith("data:image")) {
    return { ok: false, error: "settle.needSignature" };
  }

  const sale = await prisma.udhariSale.findUnique({
    where: { id: input.udhariSaleId },
    select: { id: true, customerId: true, settledAt: true },
  });
  if (!sale) return { ok: false, error: "stock.errGeneric" };
  if (sale.settledAt) return { ok: false, error: "udhari.errAlreadySettled" };

  await prisma.udhariSale.update({
    where: { id: sale.id },
    data: {
      settledAt: new Date(),
      settledBy: session.name || session.username,
      signatureData: input.signatureData,
    },
  });

  revalidatePath("/");
  revalidatePath("/customers");
  revalidatePath(`/udhari/${sale.customerId}`);
  revalidatePath(`/udhari/sale/${sale.id}`);
  return { ok: true };
}

export interface UdhariRepaymentInput {
  customerId: string;
  identifier: string; // rent id (a, b, c…) of the udhari being repaid
  hardCash: number;
  eMoney: number;
  date?: string; // yyyy-mm-dd
  note?: string;
}

/**
 * Record a repayment against an ongoing Udhari sale. amount = hardCash + eMoney
 * is money-in (e-money mirrored to money-out); it reduces that sale's
 * outstanding and shows as a "+" entry in the udhari's log.
 */
export async function recordUdhariRepayment(
  input: UdhariRepaymentInput
): Promise<ActionResult> {
  const session = await requireStockAccess();
  if (!session) return { ok: false, error: "stock.errAuth" };

  const customerId = input.customerId?.trim();
  const identifier = input.identifier?.trim().toLowerCase();
  if (!customerId || !identifier) {
    return { ok: false, error: "udhari.errPickSale" };
  }

  const hardCash = Number(input.hardCash) || 0;
  const eMoney = Number(input.eMoney) || 0;
  const amount = hardCash + eMoney;
  if (!Number.isFinite(amount) || amount <= 0 || hardCash < 0 || eMoney < 0) {
    return { ok: false, error: "stock.errAmount" };
  }

  const sale = await prisma.udhariSale.findFirst({
    where: { customerId, identifier },
    select: { id: true, settledAt: true },
  });
  if (!sale) return { ok: false, error: "udhari.errPickSale" };
  if (sale.settledAt) return { ok: false, error: "udhari.errAlreadySettled" };

  // Overpayment is allowed: the customer may hand over more than the pending
  // balance (rounding up, paying ahead), and a fully repaid sale is still open
  // until it is released with a signature. Only a settled sale is closed to
  // further repayments — that check is above.

  await prisma.udhariRepayment.create({
    data: {
      udhariSaleId: sale.id,
      hardCash,
      eMoney,
      date: parseDate(input.date),
      note: input.note?.trim() || null,
      createdBy: session.username,
    },
  });

  revalidatePath("/");
  revalidatePath("/customers");
  revalidatePath(`/udhari/${customerId}`);
  revalidatePath(`/udhari/sale/${sale.id}`);
  return { ok: true };
}
