import { prisma } from "@/lib/prisma";
import { toNumber, loanMonthInfo } from "@/lib/format";
import { sumMonthsCovered } from "@/lib/interestPeriods";

export async function getDashboardData() {
  // Money in/out panels only show today's entries. Dates are stored as local
  // noon (see parseDate in actions.ts), so a local-midnight range is safe.
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);
  const today = { gte: todayStart, lt: todayEnd };

  // Just what the money in/out rows show about a loan — never the stored
  // signature / settlement photo (base64 images, ~20 KB per settled loan).
  const collateralRef = {
    select: { identifier: true, customerId: true, customer: { select: { name: true } } },
  } as const;

  const [
    activeLoans,
    settledLoans,
    customers,
    lentAll,
    interestAll,
    goldActive,
    silverActive,
    loans,
    payments,
    topups,
    ushinas,
    sales,
    udhariSales,
    udhariRepayments,
    udhariOngoing,
    ushinaOutAgg,
    ushinaInAgg,
    miscTxns,
    vyapariPayments,
    collectionAlerts,
  ] = await Promise.all([
    prisma.collateral.count({ where: { status: "ACTIVE" } }),
    prisma.collateral.count({ where: { status: "SETTLED" } }),
    prisma.customer.count(),
    prisma.collateral.aggregate({ _sum: { amountLended: true } }),
    prisma.transaction.aggregate({
      _sum: { amount: true },
      where: { type: "INTEREST" },
    }),
    prisma.collateral.aggregate({
      _sum: { goldWeight: true },
      where: { status: "ACTIVE" },
    }),
    prisma.collateral.aggregate({
      _sum: { silverWeight: true },
      where: { status: "ACTIVE" },
    }),
    prisma.collateral.findMany({
      where: { borrowingDate: today },
      orderBy: { borrowingDate: "desc" },
      omit: { signatureData: true, settlementPhoto: true },
      include: { customer: { select: { name: true } } },
    }),
    prisma.transaction.findMany({
      where: { type: { in: ["INTEREST", "MUDDAL"] }, date: today },
      orderBy: { date: "desc" },
      include: { collateral: collateralRef },
    }),
    // Today's top-ups, plus every top-up on a loan given today: those are needed
    // to back out top-up amounts from amountLended when showing a loan's
    // original disbursal. (Older loans' top-ups are never looked at here.)
    prisma.transaction.findMany({
      where: {
        type: "TOPUP",
        OR: [{ date: today }, { collateral: { borrowingDate: today } }],
      },
      include: { collateral: collateralRef },
    }),
    prisma.ushina.findMany({
      where: { date: today },
      orderBy: { date: "desc" },
    }),
    prisma.sale.findMany({
      where: { date: today },
      orderBy: { date: "desc" },
    }),
    prisma.udhariSale.findMany({
      where: { date: today },
      orderBy: { date: "desc" },
      omit: { signatureData: true },
      include: { customer: { select: { name: true } } },
    }),
    // Udhari repayments received today: money-in (hard cash + e-money).
    prisma.udhariRepayment.findMany({
      where: { date: today },
      orderBy: { date: "desc" },
      include: {
        udhariSale: {
          select: {
            identifier: true,
            customerId: true,
            metal: true,
            type: true,
            boxNumber: true,
            quantity: true,
            weight: true,
            customer: { select: { name: true } },
          },
        },
      },
    }),
    // All ongoing (unsettled) udhari — for the 5-day pending reminder.
    prisma.udhariSale.findMany({
      where: { settledAt: null },
      select: {
        id: true,
        customerId: true,
        identifier: true,
        udhari: true,
        date: true,
        customer: { select: { name: true } },
        repayments: { select: { hardCash: true, eMoney: true } },
      },
    }),
    // All-time Ushina totals, for the outstanding-recovery reminder.
    prisma.ushina.aggregate({ _sum: { amount: true }, where: { direction: "OUT" } }),
    prisma.ushina.aggregate({ _sum: { amount: true }, where: { direction: "IN" } }),
    // Today's miscellaneous cash movements (not tied to any profile).
    prisma.miscTransaction.findMany({
      where: { date: today },
      orderBy: { date: "desc" },
    }),
    // Today's dealer payments that moved ₹ out of the drawer. Fine-gold-only
    // payments have no ₹ and stay in the dealer diary; they are excluded here.
    prisma.vyapariEntry.findMany({
      where: { direction: "OUT", date: today, amount: { gt: 0 } },
      orderBy: { date: "desc" },
      include: { dealer: { select: { name: true } } },
    }),
    // Runs alongside the queries above instead of after them.
    getCollectionAlerts(),
  ]);

  // amountLended includes top-ups; subtract them to show the original disbursal,
  // since each top-up is listed as its own money-out entry.
  const topupByCollateral = new Map<string, number>();
  for (const t of topups) {
    topupByCollateral.set(
      t.collateralId,
      (topupByCollateral.get(t.collateralId) ?? 0) + toNumber(t.amount)
    );
  }

  type MoneyInType = "INTEREST" | "MUDDAL" | "USHINA" | "SALE" | "UDHARI" | "MISC";
  // The dashboard only shows today's entries, so order them by when they were
  // actually recorded (`createdAt`) — oldest first, most recent at the bottom.
  // Business `date` is day-granular (forms store today-noon), so it can't
  // distinguish entry order; createdAt reflects the true sequence of actions.
  const byCreatedAsc = (a: { createdAt: Date }, b: { createdAt: Date }) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

  const moneyIns = [
    ...payments.map((t) => ({
      id: t.id,
      collateralId: t.collateralId as string | null,
      identifier: t.collateral.identifier as string | null,
      customerId: t.collateral.customerId as string | null,
      customerName: t.collateral.customer.name,
      // Query above restricts to INTEREST | MUDDAL (top-ups are money-out, not payments).
      type: t.type as MoneyInType,
      amount: toNumber(t.amount),
      eMoney: toNumber(t.eMoney),
      date: t.date as Date,
      createdAt: t.createdAt as Date,
      note: t.note as string | null,
    })),
    // Ushina repayment (partner paying back) shows in the money-in column.
    ...ushinas
      .filter((u) => u.direction === "IN")
      .map((u) => ({
        id: `ushina-${u.id}`,
        collateralId: null,
        identifier: null,
        customerId: null,
        customerName: u.name,
        type: "USHINA" as MoneyInType,
        amount: toNumber(u.amount),
        eMoney: toNumber(u.eMoney),
        date: u.date as Date,
        createdAt: u.createdAt as Date,
        note: u.note as string | null,
      })),
    // Jewellery sales from the stock manager show as money-in (no customer).
    ...sales.map((s) => ({
      id: `sale-${s.id}`,
      collateralId: null,
      identifier: null,
      customerId: null,
      customerName: "",
      type: "SALE" as MoneyInType,
      amount: toNumber(s.amount),
      eMoney: toNumber(s.eMoney),
      date: s.date as Date,
      createdAt: s.createdAt as Date,
      note: null as string | null,
      // Sale detail so the view can render a localised product label.
      metal: s.metal as "GOLD" | "SILVER",
      saleType: s.type as string | null,
      boxNumber: s.boxNumber as number | null,
      quantity: s.quantity as number | null,
      weight: s.weight != null ? toNumber(s.weight) : null,
    })),
    // Udhari (credit) sale: full value (hardCash + eMoney + udhari) is money-in.
    // The eMoney slice is mirrored to money-out by the auto e-money mirror below;
    // the owed (udhari) slice is mirrored as its own money-out row. So the two
    // not-in-the-drawer portions show as separate rows, not one combined figure.
    ...udhariSales.map((u) => ({
      id: `udhari-${u.id}`,
      collateralId: null,
      identifier: u.identifier as string | null,
      customerId: u.customerId as string | null,
      customerName: u.customer.name,
      type: "UDHARI" as MoneyInType,
      amount: toNumber(u.hardCash) + toNumber(u.eMoney) + toNumber(u.udhari),
      eMoney: toNumber(u.eMoney),
      date: u.date as Date,
      createdAt: u.createdAt as Date,
      note: null as string | null,
      metal: u.metal as "GOLD" | "SILVER",
      saleType: u.type as string | null,
      boxNumber: u.boxNumber as number | null,
      quantity: u.quantity as number | null,
      weight: u.weight != null ? toNumber(u.weight) : null,
    })),
    // Udhari repayments received today: money-in (hard cash + e-money). The
    // e-money slice is mirrored to money-out by the auto mirror below.
    ...udhariRepayments.map((r) => ({
      id: `udhari-repay-${r.id}`,
      collateralId: null,
      identifier: r.udhariSale.identifier as string | null,
      customerId: r.udhariSale.customerId as string | null,
      customerName: r.udhariSale.customer.name,
      type: "UDHARI" as MoneyInType,
      amount: toNumber(r.hardCash) + toNumber(r.eMoney),
      eMoney: toNumber(r.eMoney),
      date: r.date as Date,
      createdAt: r.createdAt as Date,
      note: null as string | null,
      metal: r.udhariSale.metal as "GOLD" | "SILVER",
      saleType: r.udhariSale.type as string | null,
      boxNumber: r.udhariSale.boxNumber as number | null,
      quantity: r.udhariSale.quantity as number | null,
      weight: r.udhariSale.weight != null ? toNumber(r.udhariSale.weight) : null,
    })),
    // Miscellaneous money-in: standalone, no profile to link to.
    ...miscTxns
      .filter((m) => m.direction === "IN")
      .map((m) => ({
        id: `misc-${m.id}`,
        collateralId: null,
        identifier: null,
        customerId: null,
        customerName: "",
        type: "MISC" as MoneyInType,
        amount: toNumber(m.amount),
        eMoney: 0,
        date: m.date as Date,
        createdAt: m.createdAt as Date,
        note: m.note as string | null,
      })),
  ].sort(byCreatedAsc);

  type MoneyOutType =
    | "LOAN"
    | "TOPUP"
    | "USHINA"
    | "EMONEY"
    | "UDHARI"
    | "MISC"
    | "VYAPARI";
  const moneyOuts = [
    ...loans.map((c) => ({
      id: `loan-${c.id}`,
      collateralId: c.id as string | null,
      identifier: c.identifier as string | null,
      customerId: c.customerId as string | null,
      customerName: c.customer.name,
      type: "LOAN" as MoneyOutType,
      amount: Math.max(
        0,
        toNumber(c.amountLended) - (topupByCollateral.get(c.id) ?? 0)
      ),
      date: c.borrowingDate as Date,
      createdAt: c.createdAt as Date,
      note: c.note as string | null,
    })),
    ...topups
      .filter((t) => t.date >= todayStart && t.date < todayEnd)
      .map((t) => ({
        id: t.id,
        collateralId: t.collateralId as string | null,
        identifier: t.collateral.identifier as string | null,
        customerId: t.collateral.customerId as string | null,
        customerName: t.collateral.customer.name,
        type: "TOPUP" as MoneyOutType,
        amount: toNumber(t.amount),
        date: t.date as Date,
        createdAt: t.createdAt as Date,
        note: t.note as string | null,
      })),
    // Ushina given out (loan to a partner) shows in the money-out column.
    ...ushinas
      .filter((u) => u.direction === "OUT")
      .map((u) => ({
        id: `ushina-${u.id}`,
        collateralId: null,
        identifier: null,
        customerId: null,
        customerName: u.name,
        type: "USHINA" as MoneyOutType,
        amount: toNumber(u.amount),
        date: u.date as Date,
        createdAt: u.createdAt as Date,
        note: u.note as string | null,
      })),
    // Udhari (credit) sale: the owed portion is mirrored as its own money-out
    // row (the eMoney portion is handled by the auto e-money mirror below).
    // Together with hardCash staying in the drawer, net cash effect = hardCash.
    ...udhariSales
      .filter((u) => toNumber(u.udhari) > 0)
      .map((u) => ({
      id: `udhari-out-${u.id}`,
      collateralId: null as string | null,
      identifier: u.identifier as string | null,
      customerId: u.customerId as string | null,
      customerName: u.customer.name,
      type: "UDHARI" as MoneyOutType,
      amount: toNumber(u.udhari),
      date: u.date as Date,
      createdAt: u.createdAt as Date,
      note: null as string | null,
      metal: u.metal as "GOLD" | "SILVER",
      saleType: u.type as string | null,
      boxNumber: u.boxNumber as number | null,
      quantity: u.quantity as number | null,
      weight: u.weight != null ? toNumber(u.weight) : null,
    })),
    // Miscellaneous money-out: standalone, no profile to link to.
    ...miscTxns
      .filter((m) => m.direction === "OUT")
      .map((m) => ({
        id: `misc-${m.id}`,
        collateralId: null as string | null,
        identifier: null as string | null,
        customerId: null as string | null,
        customerName: "",
        type: "MISC" as MoneyOutType,
        amount: toNumber(m.amount),
        date: m.date as Date,
        createdAt: m.createdAt as Date,
        note: m.note as string | null,
      })),
    // Dealer (Vyapari) payments: the ₹ amount is money-out; the row links to the
    // dealer's diary. Fine gold (if any) stays in the diary, not on the drawer.
    ...vyapariPayments.map((v) => ({
      id: `vyapari-${v.id}`,
      collateralId: null as string | null,
      identifier: null as string | null,
      customerId: null as string | null,
      customerName: v.dealer.name,
      type: "VYAPARI" as MoneyOutType,
      amount: toNumber(v.amount),
      date: v.date as Date,
      createdAt: v.createdAt as Date,
      note: v.note as string | null,
      dealerId: v.dealerId as string | null,
    })),
    // The e-money portion of a money-in is mirrored here as an offsetting
    // money-out so the dashboard's physical-cash view stays balanced. Only the
    // e-money slice is mirrored (hard cash stays in the drawer). Display-only —
    // no extra row is stored, so profiles/ledgers still show a single money-in (+).
    ...moneyIns
      .filter((p) => p.eMoney > 0)
      .map((p) => ({
        id: `emoney-out-${p.id}`,
        collateralId: p.collateralId,
        identifier: p.identifier,
        customerId: p.customerId,
        customerName: p.customerName,
        type: "EMONEY" as MoneyOutType,
        amount: p.eMoney,
        date: p.date,
        createdAt: p.createdAt,
        note: p.note,
        // Carry sale detail so a sale's e-money mirror shows a product label
        // and links back to the stock area rather than to Ushina.
        isSale: p.type === "SALE",
        metal: "metal" in p ? p.metal : undefined,
        saleType: "saleType" in p ? p.saleType : undefined,
        boxNumber: "boxNumber" in p ? p.boxNumber : undefined,
        quantity: "quantity" in p ? p.quantity : undefined,
        weight: "weight" in p ? p.weight : undefined,
      })),
  ].sort(byCreatedAsc);

  // Ongoing udhari (outstanding > 0), oldest first — drives the 5-day reminder.
  const udhariReminders = udhariOngoing
    .map((u) => {
      const repaid = u.repayments.reduce(
        (s, r) => s + toNumber(r.hardCash) + toNumber(r.eMoney),
        0
      );
      return {
        saleId: u.id,
        customerId: u.customerId,
        customerName: u.customer.name,
        identifier: u.identifier,
        outstanding: Math.max(0, toNumber(u.udhari) - repaid),
        date: u.date as Date,
      };
    })
    .filter((u) => u.outstanding > 0)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return {
    activeLoans,
    settledLoans,
    customers,
    udhariReminders,
    udhariPending: udhariReminders.reduce((s, u) => s + u.outstanding, 0),
    totalLent: toNumber(lentAll._sum.amountLended),
    interestCollected: toNumber(interestAll._sum.amount),
    goldHeld: toNumber(goldActive._sum.goldWeight),
    silverHeld: toNumber(silverActive._sum.silverWeight),
    moneyIns,
    moneyOuts,
    ushinaOut: toNumber(ushinaOutAgg._sum.amount),
    ushinaIn: toNumber(ushinaInAgg._sum.amount),
    ushinaOutstanding:
      toNumber(ushinaOutAgg._sum.amount) - toNumber(ushinaInAgg._sum.amount),
    collectionAlerts,
  };
}

/** Outstanding-months thresholds for the dashboard collection alerts. */
const ALERT_ORANGE_MIN = 4; // 4–6 outstanding months → orange
const ALERT_RED_MIN = 7; // 7+ outstanding months → red
const ALERT_QUIET_MONTHS = 3; // …and nothing paid in the last 3 months

export type CollectionAlertLevel = "orange" | "red";

/**
 * Customers to call about overdue interest. A customer is flagged when one of
 * their ACTIVE collaterals has
 *   - outstanding months (total months − interest months paid) of 4–6 → orange,
 *     or 7+ → red, AND
 *   - no payment at all (interest or muddal) dated within the last 3 months.
 * One row per customer at their worst level; red first, then most overdue.
 */
export async function getCollectionAlerts() {
  const now = new Date();
  const quietSince = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  quietSince.setMonth(quietSince.getMonth() - ALERT_QUIET_MONTHS);

  const collaterals = await prisma.collateral.findMany({
    where: { status: "ACTIVE" },
    select: {
      borrowingDate: true,
      customer: { select: { id: true, name: true, phone: true, address: true } },
      transactions: {
        where: { type: { in: ["INTEREST", "MUDDAL"] } },
        select: { type: true, months: true, periods: true, periodsPerMonth: true, date: true },
      },
    },
  });

  const byCustomer = new Map<
    string,
    {
      customerId: string;
      name: string;
      phone: string | null;
      address: string | null;
      level: CollectionAlertLevel;
      outstandingMonths: number;
    }
  >();

  for (const col of collaterals) {
    const monthsPaid = sumMonthsCovered(col.transactions.filter((t) => t.type === "INTEREST"));
    const outstandingMonths = loanMonthInfo(col.borrowingDate, now).month - monthsPaid;
    if (outstandingMonths < ALERT_ORANGE_MIN) continue;

    const paidRecently = col.transactions.some((t) => t.date >= quietSince);
    if (paidRecently) continue;

    const level: CollectionAlertLevel =
      outstandingMonths >= ALERT_RED_MIN ? "red" : "orange";
    const prev = byCustomer.get(col.customer.id);
    if (!prev || outstandingMonths > prev.outstandingMonths) {
      byCustomer.set(col.customer.id, {
        customerId: col.customer.id,
        name: col.customer.name,
        phone: col.customer.phone,
        address: col.customer.address,
        level,
        outstandingMonths,
      });
    }
  }

  return [...byCustomer.values()].sort(
    (a, b) =>
      Number(b.level === "red") - Number(a.level === "red") ||
      b.outstandingMonths - a.outstandingMonths
  );
}

export type CustomerKind = "all" | "customers" | "vyaparis";

/** Prisma filter for normal customers only / vyaparis only. */
function kindWhere(kind?: CustomerKind) {
  return kind === "vyaparis" ? { isVyapari: true } : kind === "customers" ? { isVyapari: false } : {};
}

export async function listCustomers(query?: string, kind?: CustomerKind) {
  const q = query?.trim();
  const customers = await prisma.customer.findMany({
    where: { ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}), ...kindWhere(kind) },
    orderBy: { name: "asc" },
    include: {
      collaterals: {
        select: { id: true, status: true, amountLended: true },
      },
    },
  });

  return customers.map((c) => {
    const active = c.collaterals.filter((col) => col.status === "ACTIVE").length;
    const totalLent = c.collaterals.reduce(
      (sum, col) => sum + toNumber(col.amountLended),
      0
    );
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      isVyapari: c.isVyapari,
      collateralCount: c.collaterals.length,
      activeCount: active,
      totalLent,
    };
  });
}

/**
 * Customers who have bought jewellery on Udhari (credit), with their total
 * pending (owed) amount. Keyed on *unreleased* sales, not unpaid ones: a fully
 * repaid sale stays listed (pending ₹0, awaiting release) until it is settled
 * with the customer's signature. Highest pending first. Powers the Udhari
 * column on the customers page.
 */
export async function listUdhariCustomers(query?: string) {
  const q = query?.trim();
  // Outstanding = owed − repayments, per unsettled sale. Fetch with repayments so
  // the pending total reflects what's actually still owed.
  const sales = await prisma.udhariSale.findMany({
    where: { settledAt: null },
    select: {
      customerId: true,
      udhari: true,
      repayments: { select: { hardCash: true, eMoney: true } },
    },
  });

  const byCustomer = new Map<
    string,
    { pending: number; count: number; awaitingRelease: number }
  >();
  for (const s of sales) {
    const repaid = s.repayments.reduce(
      (sum, r) => sum + toNumber(r.hardCash) + toNumber(r.eMoney),
      0
    );
    const outstanding = Math.max(0, toNumber(s.udhari) - repaid);
    const cur =
      byCustomer.get(s.customerId) ?? { pending: 0, count: 0, awaitingRelease: 0 };
    cur.pending += outstanding;
    cur.count += 1;
    // Paid off but not yet released with a signature — still needs action.
    if (outstanding <= 0) cur.awaitingRelease += 1;
    byCustomer.set(s.customerId, cur);
  }

  const ids = [...byCustomer.keys()];
  if (ids.length === 0) return [];

  const customers = await prisma.customer.findMany({
    where: {
      id: { in: ids },
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    select: { id: true, name: true, phone: true },
  });

  return customers
    .map((c) => {
      const info = byCustomer.get(c.id)!;
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        pending: info.pending,
        udhariCount: info.count,
        awaitingRelease: info.awaitingRelease,
      };
    })
    .sort((a, b) => b.pending - a.pending || a.name.localeCompare(b.name));
}

/**
 * One Udhari sale (rent id a, b, c…) in full — the credit-sale equivalent of
 * getCollateralDetail. Powers /udhari/sale/[id], where the sale can be repaid
 * and finally released with a signature.
 */
export async function getUdhariSaleDetail(id: string) {
  const sale = await prisma.udhariSale.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      repayments: { orderBy: { date: "asc" } },
    },
  });
  if (!sale) return null;

  const hardCash = toNumber(sale.hardCash);
  const eMoney = toNumber(sale.eMoney);
  const udhari = toNumber(sale.udhari);
  const saleValue = hardCash + eMoney + udhari;
  const settled = sale.settledAt != null;
  const repaid = sale.repayments.reduce(
    (s, r) => s + toNumber(r.hardCash) + toNumber(r.eMoney),
    0
  );
  const outstanding = settled ? 0 : Math.max(0, udhari - repaid);

  return {
    id: sale.id,
    identifier: sale.identifier,
    customerId: sale.customer.id,
    customerName: sale.customer.name,
    customerPhone: sale.customer.phone,
    metal: sale.metal as "GOLD" | "SILVER",
    type: sale.type,
    boxNumber: sale.boxNumber,
    quantity: sale.quantity,
    weight: sale.weight != null ? toNumber(sale.weight) : null,
    hardCash,
    eMoney,
    udhari,
    saleValue,
    repaid,
    outstanding,
    // Everything actually collected: paid up-front + repaid since.
    totalReceived: hardCash + eMoney + repaid,
    date: sale.date,
    createdBy: sale.createdBy,
    settled,
    settledAt: sale.settledAt,
    settledBy: sale.settledBy,
    signatureData: sale.signatureData,
    repayments: sale.repayments.map((r) => ({
      id: r.id,
      hardCash: toNumber(r.hardCash),
      eMoney: toNumber(r.eMoney),
      amount: toNumber(r.hardCash) + toNumber(r.eMoney),
      date: r.date,
      note: r.note,
    })),
  };
}

/**
 * A single customer's Udhari (credit-sale) profile — their rent-id sales
 * (a, b, c…) with totals. Deliberately kept separate from the mortgage profile
 * (getCustomerProfile): no collateral, interest or principal figures are mixed
 * in here.
 */
export async function getUdhariProfile(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    select: { id: true, name: true, phone: true, address: true, createdAt: true },
  });
  if (!customer) return null;

  const sales = await prisma.udhariSale.findMany({
    where: { customerId: id },
    orderBy: { identifier: "asc" },
    // The signature is only shown on the single-sale page, not in this list.
    omit: { signatureData: true },
    include: { repayments: { orderBy: { date: "asc" } } },
  });

  let totalSaleValue = 0;
  let totalReceived = 0;
  let totalPending = 0;

  const items = sales.map((u) => {
    const hardCash = toNumber(u.hardCash);
    const eMoney = toNumber(u.eMoney);
    const udhari = toNumber(u.udhari);
    const saleValue = hardCash + eMoney + udhari;
    const settled = u.settledAt != null;
    const repaid = u.repayments.reduce(
      (s, r) => s + toNumber(r.hardCash) + toNumber(r.eMoney),
      0
    );
    // Outstanding = owed − repayments (0 once released with signature).
    const outstanding = settled ? 0 : Math.max(0, udhari - repaid);
    totalSaleValue += saleValue;
    // Received = paid up-front (cash + e-money) + everything repaid since.
    totalReceived += hardCash + eMoney + repaid;
    totalPending += outstanding;
    return {
      id: u.id,
      identifier: u.identifier,
      metal: u.metal as "GOLD" | "SILVER",
      type: u.type,
      boxNumber: u.boxNumber,
      quantity: u.quantity,
      weight: u.weight != null ? toNumber(u.weight) : null,
      hardCash,
      eMoney,
      udhari,
      saleValue,
      repaid,
      outstanding,
      date: u.date,
      settled,
      settledAt: u.settledAt,
      settledBy: u.settledBy,
      repayments: u.repayments.map((r) => ({
        id: r.id,
        hardCash: toNumber(r.hardCash),
        eMoney: toNumber(r.eMoney),
        amount: toNumber(r.hardCash) + toNumber(r.eMoney),
        date: r.date,
        note: r.note,
      })),
    };
  });

  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    address: customer.address,
    createdAt: customer.createdAt,
    totalSaleValue,
    totalReceived,
    totalPending,
    saleCount: sales.length,
    sales: items,
  };
}

/** All Ushina (interest-free partner loans), newest first, with running totals. */
export async function listUshina() {
  const rows = await prisma.ushina.findMany({ orderBy: { date: "desc" } });
  let totalOut = 0;
  let totalIn = 0;
  for (const u of rows) {
    if (u.direction === "IN") totalIn += toNumber(u.amount);
    else totalOut += toNumber(u.amount);
  }
  return {
    totalOut,
    totalIn,
    outstanding: totalOut - totalIn,
    ushinas: rows.map((u) => ({
      id: u.id,
      name: u.name,
      amount: toNumber(u.amount),
      date: u.date,
      direction: u.direction as "OUT" | "IN",
      eMoney: toNumber(u.eMoney),
      note: u.note,
    })),
  };
}

export async function getCustomerProfile(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      collaterals: {
        orderBy: { identifier: "asc" },
        // The profile list never shows the release signature / photo.
        omit: { signatureData: true, settlementPhoto: true },
        include: {
          _count: { select: { items: true, transactions: true } },
          transactions: { select: { type: true, amount: true } },
          financierMappings: {
            where: { status: "ACTIVE" },
            select: { ticket: { select: { financierName: true } } },
          },
        },
      },
    },
  });
  if (!customer) return null;

  let totalLent = 0;
  let outstanding = 0;
  let interestCollected = 0;
  let activeCount = 0;

  const collaterals = customer.collaterals.map((col) => {
    const lent = toNumber(col.amountLended);
    const interest = col.transactions
      .filter((t) => t.type === "INTEREST")
      .reduce((s, t) => s + toNumber(t.amount), 0);
    const principalPaid = col.transactions
      .filter((t) => t.type === "MUDDAL")
      .reduce((s, t) => s + toNumber(t.amount), 0);
    const colOutstanding =
      col.status === "SETTLED" ? 0 : Math.max(0, lent - principalPaid);

    totalLent += lent;
    interestCollected += interest;
    if (col.status === "ACTIVE") {
      outstanding += colOutstanding;
      activeCount += 1;
    }

    return {
      id: col.id,
      identifier: col.identifier,
      amountLended: lent,
      interestRate: col.interestRate === null ? null : toNumber(col.interestRate),
      note: col.note,
      goldWeight: toNumber(col.goldWeight),
      silverWeight: toNumber(col.silverWeight),
      borrowingDate: col.borrowingDate,
      status: col.status,
      settledAt: col.settledAt,
      interestPaid: interest,
      principalPaid,
      outstanding: colOutstanding,
      itemCount: col._count.items,
      txnCount: col._count.transactions,
      withFinancier: col.financierMappings[0]?.ticket.financierName ?? null,
    };
  });

  return {
    id: customer.id,
    name: customer.name,
    isVyapari: customer.isVyapari,
    phone: customer.phone,
    address: customer.address,
    birthDate: customer.birthDate,
    anniversaryDate: customer.anniversaryDate,
    createdAt: customer.createdAt,
    totalLent,
    outstanding,
    interestCollected,
    activeCount,
    collaterals,
  };
}

/**
 * Full data dump for the admin backup/export: every customer (alphabetical),
 * each with all their collaterals (active + settled) and full transaction logs.
 */
export async function getBackupData() {
  const [customers, ushinaRows] = await Promise.all([
    prisma.customer.findMany({
      orderBy: { name: "asc" },
      include: {
        collaterals: {
          orderBy: { identifier: "asc" },
          // The report doesn't print the release signature / photo.
          omit: { signatureData: true, settlementPhoto: true },
          include: {
            items: true,
            transactions: { orderBy: { date: "asc" } },
          },
        },
      },
    }),
    prisma.ushina.findMany({ orderBy: { date: "asc" } }),
  ]);

  let grandLent = 0;
  let grandInterest = 0;
  let grandPrincipalPaid = 0;
  let grandOutstanding = 0;

  const data = customers.map((customer) => {
    const collaterals = customer.collaterals.map((col) => {
      const interestPaid = col.transactions
        .filter((t) => t.type === "INTEREST")
        .reduce((s, t) => s + toNumber(t.amount), 0);
      const principalPaid = col.transactions
        .filter((t) => t.type === "MUDDAL")
        .reduce((s, t) => s + toNumber(t.amount), 0);
      const advancesTotal = col.transactions
        .filter((t) => t.type === "TOPUP")
        .reduce((s, t) => s + toNumber(t.amount), 0);
      const lent = toNumber(col.amountLended);
      const outstanding =
        col.status === "SETTLED" ? 0 : Math.max(0, lent - principalPaid);

      grandLent += lent;
      grandInterest += interestPaid;
      grandPrincipalPaid += principalPaid;
      grandOutstanding += outstanding;

      return {
        identifier: col.identifier,
        amountLended: lent,
        originalPrincipal: Math.max(0, lent - advancesTotal),
        advancesTotal,
        interestRate: col.interestRate === null ? null : toNumber(col.interestRate),
        goldWeight: toNumber(col.goldWeight),
        silverWeight: toNumber(col.silverWeight),
        borrowingDate: col.borrowingDate,
        status: col.status,
        note: col.note,
        settledAt: col.settledAt,
        settledBy: col.settledBy,
        interestPaid,
        principalPaid,
        outstanding,
        items: col.items.map((it) => ({
          metal: it.metal,
          type: it.type,
          weight: it.weight ? toNumber(it.weight) : null,
          purity: it.purity === null ? null : toNumber(it.purity),
          quantity: it.quantity,
          note: it.note,
        })),
        transactions: col.transactions.map((t) => ({
          type: t.type,
          amount: toNumber(t.amount),
          eMoney: toNumber(t.eMoney),
          date: t.date,
          note: t.note,
        })),
      };
    });

    return {
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      note: customer.note,
      createdAt: customer.createdAt,
      collaterals,
    };
  });

  const ushinas = ushinaRows.map((u) => ({
    name: u.name,
    amount: toNumber(u.amount),
    date: u.date,
    direction: u.direction as "OUT" | "IN",
    eMoney: toNumber(u.eMoney),
    note: u.note,
  }));
  const ushinaOut = ushinas
    .filter((u) => u.direction === "OUT")
    .reduce((s, u) => s + u.amount, 0);
  const ushinaIn = ushinas
    .filter((u) => u.direction === "IN")
    .reduce((s, u) => s + u.amount, 0);
  const ushinaTotal = ushinaOut - ushinaIn;

  return {
    generatedAt: new Date(),
    totals: {
      customers: customers.length,
      collaterals: data.reduce((s, c) => s + c.collaterals.length, 0),
      totalLent: grandLent,
      interestCollected: grandInterest,
      principalRecovered: grandPrincipalPaid,
      outstanding: grandOutstanding,
      ushinaOut,
      ushinaIn,
      ushinaTotal,
    },
    customers: data,
    ushinas,
  };
}

export type BackupData = Awaited<ReturnType<typeof getBackupData>>;

export async function getCollateralDetail(id: string) {
  const col = await prisma.collateral.findUnique({
    where: { id },
    include: {
      customer: true,
      items: true,
      transactions: { orderBy: { date: "desc" } },
      proof: true,
      financierMappings: {
        where: { status: "ACTIVE" },
        select: { financierItemNo: true, ticket: { select: { id: true, financierName: true } } },
      },
    },
  });
  if (!col) return null;
  const fin = col.financierMappings[0];

  const interestPaid = col.transactions
    .filter((t) => t.type === "INTEREST")
    .reduce((s, t) => s + toNumber(t.amount), 0);
  const principalPaid = col.transactions
    .filter((t) => t.type === "MUDDAL")
    .reduce((s, t) => s + toNumber(t.amount), 0);
  const advancesTotal = col.transactions
    .filter((t) => t.type === "TOPUP")
    .reduce((s, t) => s + toNumber(t.amount), 0);
  // Loan months already covered by interest payments (for "outstanding months").
  const interestMonthsPaid = sumMonthsCovered(col.transactions.filter((t) => t.type === "INTEREST"));
  // amountLended already includes every top-up; the original loan is derived.
  const lent = toNumber(col.amountLended);
  const originalPrincipal = Math.max(0, lent - advancesTotal);

  return {
    id: col.id,
    identifier: col.identifier,
    customerId: col.customerId,
    customerName: col.customer.name,
    isVyapari: col.customer.isVyapari,
    amountLended: lent,
    originalPrincipal,
    advancesTotal,
    interestRate: col.interestRate === null ? null : toNumber(col.interestRate),
    goldWeight: toNumber(col.goldWeight),
    silverWeight: toNumber(col.silverWeight),
    borrowingDate: col.borrowingDate,
    status: col.status,
    note: col.note,
    settledAt: col.settledAt,
    settledBy: col.settledBy,
    signatureData: col.signatureData,
    settlementPhoto: col.settlementPhoto,
    // Re-pledged to a financier (an active ticket): not in the vault, can't be released.
    withFinancier: fin
      ? { ticketId: fin.ticket.id, financierName: fin.ticket.financierName, itemNo: fin.financierItemNo }
      : null,
    // KYC captured at Money Out (optional; any of the three may be missing).
    loanProof: col.proof
      ? {
          idProofPhoto: col.proof.idProofPhoto,
          customerPhoto: col.proof.customerPhoto,
          signature: col.proof.signature,
        }
      : null,
    interestPaid,
    principalPaid,
    outstanding: col.status === "SETTLED" ? 0 : Math.max(0, lent - principalPaid),
    totalReceived: interestPaid + principalPaid,
    interestMonthsPaid,
    items: col.items.map((it) => ({
      id: it.id,
      metal: it.metal,
      type: it.type,
      weight: it.weight ? toNumber(it.weight) : null,
      purity: it.purity === null ? null : toNumber(it.purity),
      quantity: it.quantity,
      note: it.note,
    })),
    transactions: col.transactions.map((t) => ({
      id: t.id,
      type: t.type,
      amount: toNumber(t.amount),
      eMoney: toNumber(t.eMoney),
      date: t.date,
      note: t.note,
      months: t.months,
      periods: t.periods,
      periodsPerMonth: t.periodsPerMonth,
      interestRate: t.interestRate === null ? null : toNumber(t.interestRate),
    })),
  };
}

/** A summary period: [from, to) in local time. Omitted = all time. */
export interface SummaryRange {
  from: Date;
  to: Date; // exclusive
}

/**
 * Whole-book summary of the mortgage section (Customers page). Uses the same
 * rules as the customer profile: a loan's outstanding = amount lent − principal
 * (muddal) repaid, and outstanding months = loan months − interest months paid.
 *
 * With a period (a month or a day): money that moved — loans given (new loans
 * + extra advances), interest and principal received, loans settled — counts
 * only inside the period; what is held — active loans, outstanding, metal,
 * overdue, interest due — is as it stood at the end of the period (or now,
 * for a period still running). Without one: all time, as of now.
 */
export async function getMortgageSummary(range?: SummaryRange, kind?: CustomerKind) {
  const now = new Date();
  // "As of" moment for holdings: the end of the period, never in the future.
  const asOf = range && range.to.getTime() - 1 < now.getTime() ? new Date(range.to.getTime() - 1) : now;
  const inRange = (d: Date | null) =>
    !!d && (!range || (d >= range.from && d < range.to));

  const cols = await prisma.collateral.findMany({
    where: { customer: kindWhere(kind) },
    select: {
      status: true,
      settledAt: true,
      customerId: true,
      amountLended: true,
      interestRate: true,
      borrowingDate: true,
      goldWeight: true,
      silverWeight: true,
      items: { select: { metal: true, weight: true, purity: true } },
      transactions: { select: { type: true, amount: true, months: true, periods: true, periodsPerMonth: true, date: true } },
    },
  });

  let activeLoans = 0;
  const activeCustomers = new Set<string>();
  let newLoans = 0;
  let settledLoans = 0;
  let lent = 0;
  let extraAdvances = 0;
  let outstanding = 0;
  let interestReceived = 0;
  let principalRepaid = 0;
  let goldHeld = 0;
  let silverHeld = 0;
  let fineGold = 0;
  let fineSilver = 0;
  let overdueLoans = 0;
  let interestDue = 0;
  let loansWithoutRate = 0;

  for (const col of cols) {
    const txns = col.transactions;
    const sum = (type: string, pick: (d: Date) => boolean) =>
      txns.filter((t) => t.type === type && pick(t.date)).reduce((s, t) => s + toNumber(t.amount), 0);
    // amountLended already includes every top-up; the original loan is derived.
    const allTopups = sum("TOPUP", () => true);
    const original = toNumber(col.amountLended) - allTopups;

    // ── Money that moved in the period ──
    if (inRange(col.borrowingDate)) {
      newLoans += 1;
      lent += original;
    }
    const topupsIn = sum("TOPUP", (d) => inRange(d));
    extraAdvances += topupsIn;
    lent += topupsIn;
    interestReceived += sum("INTEREST", (d) => inRange(d));
    principalRepaid += sum("MUDDAL", (d) => inRange(d));
    if (col.status === "SETTLED" && inRange(col.settledAt)) settledLoans += 1;

    // ── Holdings as of `asOf` ──
    const activeAt =
      col.borrowingDate <= asOf && (col.status === "ACTIVE" || (col.settledAt !== null && col.settledAt > asOf));
    if (!activeAt) continue;
    activeLoans += 1;
    activeCustomers.add(col.customerId);
    const upTo = (d: Date) => d <= asOf;
    const lentAsOf = original + sum("TOPUP", upTo);
    const owed = Math.max(0, lentAsOf - sum("MUDDAL", upTo));
    outstanding += owed;
    goldHeld += toNumber(col.goldWeight);
    silverHeld += toNumber(col.silverWeight);
    for (const it of col.items) {
      if (it.weight === null || it.purity === null) continue;
      const fine = (toNumber(it.weight) * toNumber(it.purity)) / 100;
      if (it.metal === "GOLD") fineGold += fine;
      else fineSilver += fine;
    }

    const monthsPaid = sumMonthsCovered(txns.filter((t) => t.type === "INTEREST" && upTo(t.date)));
    const unpaidMonths = Math.max(0, loanMonthInfo(col.borrowingDate, asOf).month - monthsPaid);
    if (unpaidMonths >= ALERT_ORANGE_MIN) overdueLoans += 1;
    if (unpaidMonths > 0) {
      if (col.interestRate === null) loansWithoutRate += 1;
      else interestDue += (unpaidMonths * owed * toNumber(col.interestRate)) / 100;
    }
  }

  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    asOf: asOf.toISOString(),
    activeLoans,
    activeCustomers: activeCustomers.size,
    newLoans,
    settledLoans,
    totalLent: r2(lent),
    extraAdvances: r2(extraAdvances),
    outstanding: r2(outstanding),
    interestReceived: r2(interestReceived),
    principalRepaid: r2(principalRepaid),
    goldHeld: r3(goldHeld),
    silverHeld: r3(silverHeld),
    fineGold: r3(fineGold),
    fineSilver: r3(fineSilver),
    overdueLoans,
    interestDue: Math.round(interestDue),
    loansWithoutRate,
  };
}

export type MortgageSummary = Awaited<ReturnType<typeof getMortgageSummary>>;
