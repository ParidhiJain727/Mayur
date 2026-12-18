"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCrmSession } from "@/lib/auth";

export interface PurchaseProofInput {
  customerName: string;
  signature: string; // PNG data URL from the signature pad
  photo: string; // JPEG data URL from the live camera
  note?: string;
}

export type ProofResult = { ok: true } | { ok: false; error: string };

/** Downscaled photos are ~50–150 KB; reject anything far larger or not an image. */
const MAX_IMAGE_CHARS = 1_500_000;
function isImage(v: unknown): v is string {
  return typeof v === "string" && v.startsWith("data:image/") && v.length <= MAX_IMAGE_CHARS;
}

/**
 * Save the signature and photo an employee takes when a customer buys. This is
 * the only thing an employee can write: it stores the two images and a name, and
 * nothing else (no amounts, no sale, no customer record). The owner reads them
 * back and matches them to the sale.
 */
export async function savePurchaseProof(input: PurchaseProofInput): Promise<ProofResult> {
  const session = await getCrmSession();
  if (!session) return { ok: false, error: "unauthorised" };

  const customerName = input.customerName?.trim().slice(0, 120);
  if (!customerName) return { ok: false, error: "proof.errName" };
  if (!isImage(input.signature)) return { ok: false, error: "settle.needSignature" };
  if (!isImage(input.photo)) return { ok: false, error: "settle.needPhoto" };

  await prisma.purchaseProof.create({
    data: {
      customerName,
      signature: input.signature,
      photo: input.photo,
      note: input.note?.trim().slice(0, 300) || null,
      createdBy: session.name || session.username,
    },
  });

  revalidatePath("/proofs");
  return { ok: true };
}
