-- Signature + photo captured by an employee when a customer buys something.

-- CreateTable
CREATE TABLE "PurchaseProof" (
    "id" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "photo" TEXT NOT NULL,
    "note" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PurchaseProof_createdAt_idx" ON "PurchaseProof"("createdAt");
