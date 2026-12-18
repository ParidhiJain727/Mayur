-- AlterTable
ALTER TABLE "OldGoldProof" ADD COLUMN     "purchaseId" TEXT;

-- CreateTable
CREATE TABLE "OldGoldPurchase" (
    "id" TEXT NOT NULL,
    "metal" "Metal" NOT NULL DEFAULT 'GOLD',
    "date" TIMESTAMP(3) NOT NULL,
    "sellerName" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OldGoldPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OldGoldLine" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "ornament" TEXT NOT NULL,
    "ornamentOther" TEXT,
    "weight" DECIMAL(10,3) NOT NULL,
    "purity" DECIMAL(5,2),
    "fineWeight" DECIMAL(10,3),
    "amount" DECIMAL(14,2),

    CONSTRAINT "OldGoldLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OldGoldPurchase_date_idx" ON "OldGoldPurchase"("date");

-- CreateIndex
CREATE INDEX "OldGoldLine_purchaseId_idx" ON "OldGoldLine"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldProof_purchaseId_key" ON "OldGoldProof"("purchaseId");

-- AddForeignKey
ALTER TABLE "OldGoldProof" ADD CONSTRAINT "OldGoldProof_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "OldGoldPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldLine" ADD CONSTRAINT "OldGoldLine_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "OldGoldPurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

