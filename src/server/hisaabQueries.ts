import { prisma } from "@/lib/prisma";
import { toNumber } from "@/lib/format";
import { sumMonthsCovered } from "@/lib/interestPeriods";

/**
 * The read-only "hisaab" (account statement) of ONE customer, for an employee
 * to show them across the counter. It carries only what the customer is entitled
 * to see about their own account. It leaves out the address and personal dates,
 * KYC photos, signatures, internal notes and financier details.
 */
export async function getHisaab(customerId: string) {
  const c = await prisma.customer.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      name: true,
      phone: true,
      isVyapari: true,
      collaterals: {
        orderBy: { identifier: "asc" },
        select: {
          id: true,
          identifier: true,
          amountLended: true,
          interestRate: true,
          borrowingDate: true,
          status: true,
          settledAt: true,
          items: {
            select: { id: true, metal: true, type: true, weight: true, quantity: true },
          },
          transactions: {
            orderBy: { date: "desc" },
            select: {
              id: true,
              type: true,
              amount: true,
              date: true,
              months: true,
              periods: true,
              periodsPerMonth: true,
            },
          },
        },
      },
      udhariSales: {
        orderBy: { date: "desc" },
        select: {
          id: true,
          identifier: true,
          metal: true,
          type: true,
          quantity: true,
          weight: true,
          udhari: true,
          date: true,
          settledAt: true,
          repayments: { select: { hardCash: true, eMoney: true } },
        },
      },
    },
  });
  if (!c) return null;

  const loans = c.collaterals.map((col) => {
    const lent = toNumber(col.amountLended);
    const interestPaid = col.transactions
      .filter((t) => t.type === "INTEREST")
      .reduce((s, t) => s + toNumber(t.amount), 0);
    const principalPaid = col.transactions
      .filter((t) => t.type === "MUDDAL")
      .reduce((s, t) => s + toNumber(t.amount), 0);
    return {
      id: col.id,
      identifier: col.identifier,
      amountLended: lent,
      interestRate: col.interestRate === null ? null : toNumber(col.interestRate),
      borrowingDate: col.borrowingDate,
      status: col.status as "ACTIVE" | "SETTLED",
      settledAt: col.settledAt,
      interestPaid,
      principalPaid,
      interestMonthsPaid: sumMonthsCovered(col.transactions.filter((t) => t.type === "INTEREST")),
      outstanding: col.status === "SETTLED" ? 0 : Math.max(0, lent - principalPaid),
      items: col.items.map((it) => ({
        id: it.id,
        metal: it.metal as "GOLD" | "SILVER",
        type: it.type,
        weight: it.weight ? toNumber(it.weight) : null,
        quantity: it.quantity,
      })),
      payments: col.transactions.map((t) => ({
        id: t.id,
        type: t.type as "INTEREST" | "MUDDAL" | "TOPUP",
        amount: toNumber(t.amount),
        date: t.date,
        months: t.months,
        periods: t.periods,
        periodsPerMonth: t.periodsPerMonth,
      })),
    };
  });

  const udhari = c.udhariSales.map((u) => {
    const owed = toNumber(u.udhari);
    const repaid = u.repayments.reduce((s, r) => s + toNumber(r.hardCash) + toNumber(r.eMoney), 0);
    return {
      id: u.id,
      identifier: u.identifier,
      metal: u.metal as "GOLD" | "SILVER",
      type: u.type,
      quantity: u.quantity,
      weight: u.weight ? toNumber(u.weight) : null,
      date: u.date,
      owed,
      repaid,
      settled: u.settledAt != null,
      pending: u.settledAt ? 0 : Math.max(0, owed - repaid),
    };
  });

  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    isVyapari: c.isVyapari,
    loans,
    udhari,
    totalOutstanding:
      loans.reduce((s, l) => s + l.outstanding, 0) + udhari.reduce((s, u) => s + u.pending, 0),
  };
}

export type Hisaab = NonNullable<Awaited<ReturnType<typeof getHisaab>>>;
