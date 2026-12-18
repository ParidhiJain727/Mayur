import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAnySession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";

/**
 * Suggests previously-used Ushina partner names. Returns distinct names
 * matching the query, so an admin can pick a repeat partner instead of
 * retyping (and spelling them consistently).
 */
export async function GET(req: Request) {
  const session = await getAnySession();
  if (!session) return NextResponse.json({ results: [] }, { status: 401 });
  if (isStaff(session)) return NextResponse.json({ results: [] }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) return NextResponse.json({ results: [] });

  const rows = await prisma.ushina.findMany({
    where: { name: { contains: q, mode: "insensitive" } },
    distinct: ["name"],
    orderBy: { name: "asc" },
    take: 8,
    select: { name: true },
  });

  return NextResponse.json({ results: rows.map((r) => r.name) });
}
