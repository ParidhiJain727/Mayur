import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import PurchaseProofsList from "@/components/proof/PurchaseProofsList";

export const dynamic = "force-dynamic";

/** Owner-only: the signatures and photos employees captured when customers bought. */
export default async function PurchaseProofsPage() {
  // getSession() reads only the owner's cookie, so an employee can never load this.
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/");

  const proofs = await prisma.purchaseProof.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <PurchaseProofsList
      proofs={proofs.map((p) => ({
        id: p.id,
        customerName: p.customerName,
        signature: p.signature,
        photo: p.photo,
        note: p.note,
        createdBy: p.createdBy,
        createdAt: p.createdAt.toISOString(),
      }))}
    />
  );
}
