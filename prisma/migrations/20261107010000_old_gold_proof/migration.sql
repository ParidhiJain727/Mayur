-- CreateTable
CREATE TABLE "OldGoldProof" (
    "id" TEXT NOT NULL,
    "itemId" TEXT,
    "ledgerEntryId" TEXT,
    "idProofPhoto" TEXT NOT NULL,
    "sellerPhoto" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OldGoldProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldProof_itemId_key" ON "OldGoldProof"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "OldGoldProof_ledgerEntryId_key" ON "OldGoldProof"("ledgerEntryId");

-- AddForeignKey
ALTER TABLE "OldGoldProof" ADD CONSTRAINT "OldGoldProof_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OldGoldProof" ADD CONSTRAINT "OldGoldProof_ledgerEntryId_fkey" FOREIGN KEY ("ledgerEntryId") REFERENCES "InventoryLedgerEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

