import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnySession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";
import { nextIdentifier } from "@/lib/identifier";
import { toNumber } from "@/lib/format";

/**
 * Udhari info for a customer:
 *  - `nextId`: next available rent id (a, b, c…), computed over ALL of the
 *    customer's udhari sales so letters never collide with the unique constraint.
 *  - `ongoing`: every sale not yet released with a signature, for the repayment
 *    picker (id, identifier, outstanding). Fully repaid sales stay in the list —
 *    they are still open until settled, and overpayment is allowed.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAnySession();
  if (!session) return NextResponse.json({ nextId: "a", ongoing: [] }, { status: 401 });
  // Udhari belongs to the stock area; employees have no access to it.
  if (isStaff(session)) return NextResponse.json({ nextId: "a", ongoing: [] }, { status: 403 });

  const { id } = await params;
  const sales = await prisma.udhariSale.findMany({
    where: { customerId: id },
    orderBy: { identifier: "asc" },
    select: {
      id: true,
      identifier: true,
      udhari: true,
      settledAt: true,
      repayments: { select: { hardCash: true, eMoney: true } },
    },
  });

  const used = sales.map((s) => s.identifier);
  const ongoing = sales
    .filter((s) => s.settledAt == null)
    .map((s) => {
      const repaid = s.repayments.reduce(
        (sum, r) => sum + toNumber(r.hardCash) + toNumber(r.eMoney),
        0
      );
      const outstanding = Math.max(0, toNumber(s.udhari) - repaid);
      return { id: s.id, identifier: s.identifier, outstanding };
    });

  return NextResponse.json({ nextId: nextIdentifier(used), used, ongoing });
}
