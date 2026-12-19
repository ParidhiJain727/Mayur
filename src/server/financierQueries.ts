import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";
import { dailyInterest, interestDays, type Holdings } from "@/lib/financier";

type Piece = { metal: string; weight: Parameters<typeof toNumber>[0]; purity: Parameters<typeof toNumber>[0] };

/** Fine (weight x purity%) and the grams that have a purity, per metal — same rule as the collateral page. */
function fineOf(pieces: Piece[]): Pick<Holdings, "goldFine" | "silverFine" | "goldCovered" | "silverCovered"> {
  const out = { goldFine: 0, silverFine: 0, goldCovered: 0, silverCovered: 0 };
  for (const p of pieces) {
    const w = toNumber(p.weight);
    if (!w || p.purity === null || p.purity === undefined) continue;
    const fine = (w * toNumber(p.purity)) / 100;
    if (p.metal === "GOLD") {
      out.goldFine += fine;
      out.goldCovered += w;
    } else if (p.metal === "SILVER") {
      out.silverFine += fine;
      out.silverCovered += w;
    }
  }
  return out;
}

// Financier (re-pledging): the shop as a borrower. Every forwarded item
// (Sr No.) is its own loan with the financier — own principal, daily interest
// at the financier's yearly rate, own payments and settlement. Plain,
// serialisable shapes.

export interface VaultCollateral extends Pick<Holdings, "goldFine" | "silverFine" | "goldCovered" | "silverCovered"> {
  id: string;
  identifier: string;
  customerId: string;
  customerName: string;
  isVyapari: boolean;
  amountLended: number;
  outstanding: number;
  goldWeight: number;
  silverWeight: number;
  borrowingDate: string;
}

export interface FinancierPaymentRow {
  id: string;
  type: "INTEREST" | "MUDDAL";
  amount: number;
  hardCash: number;
  eMoney: number;
  days: number | null;
  interestRate: number | null; // % per year
  date: string;
  note: string | null;
}

export interface FinancierItemRow extends Pick<Holdings, "goldFine" | "silverFine" | "goldCovered" | "silverCovered"> {
  id: string; // mapping id
  ticketId: string;
  srNo: number;
  financierName: string;
  collateralId: string;
  identifier: string; // original collateral id (a, b … or 1, 2 …)
  customerId: string;
  customerName: string;
  isVyapari: boolean;
  goldWeight: number;
  silverWeight: number;
  date: string; // borrowed from the financier on
  ratePa: number; // % per year
  principal: number; // borrowed against this item
  status: "ACTIVE" | "SETTLED";
  settledAt: string | null;
  muddalPaid: number;
  interestPaid: number;
  outstanding: number; // principal − muddal paid
  daysElapsed: number; // borrowing → today (or settlement)
  daysPaid: number; // covered by interest payments
  dueDays: number; // still payable
  interestDue: number; // outstanding × rate × due days ÷ 365 (₹, to the paisa)
  payments: FinancierPaymentRow[]; // oldest first
  // Where the collateral is now (for settled items): back in the vault,
  // returned to the customer, or forwarded again (to `nowWith`).
  collateralNow: "VAULT" | "RETURNED" | "WITH_FINANCIER";
  nowWith: string | null;
}

export interface FinancierGroup {
  name: string; // financier
  items: FinancierItemRow[]; // by Sr No.
}

/** Everything the Financier page needs. */
export async function getFinancierPage() {
  const now = new Date();
  const [vaultRows, mappings] = await Promise.all([
    // Active collaterals still in the vault: not an active item with any financier.
    prisma.collateral.findMany({
      where: { status: "ACTIVE", financierMappings: { none: { status: "ACTIVE" } } },
      select: {
        id: true,
        identifier: true,
        amountLended: true,
        goldWeight: true,
        silverWeight: true,
        borrowingDate: true,
        customer: { select: { id: true, name: true, isVyapari: true } },
        transactions: { where: { type: "MUDDAL" }, select: { amount: true } },
        items: { select: { metal: true, weight: true, purity: true } },
      },
    }),
    prisma.financierCollateralMapping.findMany({
      include: {
        ticket: { select: { id: true, financierName: true, date: true, interestRate: true } },
        collateral: {
          select: {
            id: true,
            identifier: true,
            status: true,
            goldWeight: true,
            silverWeight: true,
            items: { select: { metal: true, weight: true, purity: true } },
            customer: { select: { id: true, name: true, isVyapari: true } },
          },
        },
        payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
      },
    }),
  ]);

  const vault: VaultCollateral[] = vaultRows
    .map((c) => {
      const lent = toNumber(c.amountLended);
      const paid = c.transactions.reduce((s, t) => s + toNumber(t.amount), 0);
      return {
        id: c.id,
        identifier: c.identifier,
        customerId: c.customer.id,
        customerName: c.customer.name,
        isVyapari: c.customer.isVyapari,
        amountLended: lent,
        outstanding: Math.max(0, lent - paid),
        goldWeight: toNumber(c.goldWeight),
        silverWeight: toNumber(c.silverWeight),
        ...fineOf(c.items),
        borrowingDate: c.borrowingDate.toISOString(),
      };
    })
    .sort(
      (a, b) =>
        a.customerName.localeCompare(b.customerName, "en", { sensitivity: "base" }) ||
        a.identifier.localeCompare(b.identifier, "en", { numeric: true })
    );

  // Collateral → the financier it is with right now (an active item).
  const withNow = new Map<string, string>();
  for (const m of mappings) if (m.status === "ACTIVE") withNow.set(m.collateralId, m.ticket.financierName);

  const items: FinancierItemRow[] = mappings.map((m) => {
    const principal = toNumber(m.principal);
    const ratePa = toNumber(m.ticket.interestRate);
    const of = (type: string) => m.payments.filter((p) => p.type === type);
    const muddalPaid = of("MUDDAL").reduce((n, p) => n + toNumber(p.amount), 0);
    const interestPaid = of("INTEREST").reduce((n, p) => n + toNumber(p.amount), 0);
    const daysPaid = of("INTEREST").reduce((n, p) => n + (p.days ?? 0), 0);
    const outstanding = Math.max(0, Math.round((principal - muddalPaid) * 100) / 100);
    const asOf = m.status === "SETTLED" && m.settledAt ? m.settledAt : now;
    const daysElapsed = interestDays(m.ticket.date, asOf);
    const dueDays = Math.max(0, daysElapsed - daysPaid);
    return {
      id: m.id,
      ticketId: m.ticket.id,
      srNo: m.financierItemNo,
      financierName: m.ticket.financierName,
      collateralId: m.collateral.id,
      identifier: m.collateral.identifier,
      customerId: m.collateral.customer.id,
      customerName: m.collateral.customer.name,
      isVyapari: m.collateral.customer.isVyapari,
      goldWeight: toNumber(m.collateral.goldWeight),
      silverWeight: toNumber(m.collateral.silverWeight),
      ...fineOf(m.collateral.items),
      date: m.ticket.date.toISOString(),
      ratePa,
      principal,
      status: m.status,
      settledAt: m.settledAt ? m.settledAt.toISOString() : null,
      muddalPaid,
      interestPaid,
      outstanding,
      daysElapsed,
      daysPaid,
      dueDays,
      interestDue: m.status === "ACTIVE" ? Math.round(dailyInterest(outstanding, ratePa, dueDays) * 100) / 100 : 0,
      payments: m.payments.map((p) => ({
        id: p.id,
        type: p.type,
        amount: toNumber(p.amount),
        hardCash: toNumber(p.hardCash),
        eMoney: toNumber(p.eMoney),
        days: p.days,
        interestRate: p.interestRate === null ? null : toNumber(p.interestRate),
        date: p.date.toISOString(),
        note: p.note,
      })),
      collateralNow: withNow.has(m.collateralId)
        ? "WITH_FINANCIER"
        : m.collateral.status === "ACTIVE"
          ? "VAULT"
          : "RETURNED",
      nowWith: withNow.get(m.collateralId) ?? null,
    };
  });

  // One group per financier (name compared without case), items by Sr No.
  const byName = new Map<string, FinancierGroup>();
  for (const it of items) {
    const key = it.financierName.trim().toLowerCase();
    const g = byName.get(key) ?? { name: it.financierName, items: [] };
    g.items.push(it);
    byName.set(key, g);
  }
  const groups = [...byName.values()]
    .map((g) => ({ ...g, items: g.items.sort((a, b) => a.srNo - b.srNo) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));

  // Next Sr No. per financier (lower-cased name): one running series each, never reused.
  const nextItemNo: Record<string, number> = {};
  for (const [key, g] of byName) nextItemNo[key] = Math.max(...g.items.map((i) => i.srNo)) + 1;

  return {
    vault,
    groups,
    financierNames: groups.map((g) => g.name),
    nextItemNo,
  };
}

export type FinancierPageData = Awaited<ReturnType<typeof getFinancierPage>>;
