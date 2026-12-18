import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Serves one image of an old-gold proof as a real image file, so tables can
 * show lazy-loaded thumbnails (and the browser can cache them) instead of
 * inlining data URLs into the page. Proofs never change once saved, so the
 * response is cached privately for a long time.
 *
 *   /api/gold/proof/<proofId>/id         → seller's ID-proof photo
 *   /api/gold/proof/<proofId>/seller     → seller's photo
 *   /api/gold/proof/<proofId>/signature  → seller's signature
 */
const FIELD = {
  id: "idProofPhoto",
  seller: "sellerPhoto",
  signature: "signature",
} as const;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; kind: string }> }
) {
  // Only the gold inventory manager or an admin may see these.
  const session = await getSession("gold");
  if (!session || (session.role !== "gold" && session.role !== "admin")) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { id, kind } = await params;
  const field = FIELD[kind as keyof typeof FIELD];
  if (!field) return NextResponse.json({ ok: false }, { status: 404 });

  const proof = await prisma.oldGoldProof.findUnique({
    where: { id },
    select: { [field]: true },
  });
  const dataUrl = (proof as Record<string, string> | null)?.[field];
  const m = dataUrl?.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!m) return NextResponse.json({ ok: false }, { status: 404 });

  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
