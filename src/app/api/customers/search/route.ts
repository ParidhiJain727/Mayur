import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnySession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";

export async function GET(req: Request) {
  const session = await getAnySession();
  if (!session) return NextResponse.json({ results: [] }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) return NextResponse.json({ results: [] });
  // kind=vyapari → only vyapari customers; kind=normal → only the rest; absent → all.
  const kind = searchParams.get("kind");

  const customers = await prisma.customer.findMany({
    where: {
      name: { contains: q, mode: "insensitive" },
      ...(kind === "vyapari" ? { isVyapari: true } : kind === "normal" ? { isVyapari: false } : {}),
    },
    orderBy: { name: "asc" },
    take: 8,
    select: {
      id: true,
      name: true,
      phone: true,
      address: true,
      birthDate: true,
      anniversaryDate: true,
      isVyapari: true,
      _count: { select: { collaterals: true } },
    },
  });

  // Employees only need to pick the right person to open their hisaab: no
  // address, birth or anniversary dates.
  const limited = isStaff(session);
  return NextResponse.json({
    results: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: limited ? null : c.address,
      birthDate: limited ? null : c.birthDate,
      anniversaryDate: limited ? null : c.anniversaryDate,
      isVyapari: c.isVyapari,
      collateralCount: c._count.collaterals,
    })),
  });
}
