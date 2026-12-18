import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnySession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";
import { toNumber } from "@/lib/format";
import { sumMonthsCovered } from "@/lib/interestPeriods";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAnySession();
  if (!session) return NextResponse.json({ collaterals: [] }, { status: 401 });
  // Employees see a customer's hisaab through their own read-only page only.
  if (isStaff(session)) return NextResponse.json({ collaterals: [] }, { status: 403 });

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status"); // ACTIVE | SETTLED | null

  const collaterals = await prisma.collateral.findMany({
    where: {
      customerId: id,
      ...(status === "ACTIVE" || status === "SETTLED" ? { status } : {}),
    },
    orderBy: { identifier: "asc" },
    select: {
      id: true,
      identifier: true,
      amountLended: true,
      status: true,
      borrowingDate: true,
      interestRate: true,
      transactions: { select: { type: true, amount: true, months: true, periods: true, periodsPerMonth: true } },
    },
  });

  return NextResponse.json({
    collaterals: collaterals.map((c) => {
      const lent = toNumber(c.amountLended);
      const principalPaid = c.transactions
        .filter((t) => t.type === "MUDDAL")
        .reduce((s, t) => s + toNumber(t.amount), 0);
      // Loan months covered (half / third-monthly vyapari periods count as parts).
      const monthsPaid = sumMonthsCovered(c.transactions.filter((t) => t.type === "INTEREST"));
      return {
        id: c.id,
        identifier: c.identifier,
        amountLended: lent,
        status: c.status,
        borrowingDate: c.borrowingDate,
        interestRate: c.interestRate === null ? null : toNumber(c.interestRate),
        outstanding: c.status === "SETTLED" ? 0 : Math.max(0, lent - principalPaid),
        monthsPaid,
      };
    }),
  });
}
