-- CreateTable
CREATE TABLE "InventorySale" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "pieces" INTEGER NOT NULL,
    "pieceIndexes" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "weight" DECIMAL(10,3),
    "partyName" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventorySale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventorySale_itemId_idx" ON "InventorySale"("itemId");

-- AddForeignKey
ALTER TABLE "InventorySale" ADD CONSTRAINT "InventorySale_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sets of 2+ pieces are now sold piece by piece. Carry over any set that was
-- already marked sold as one sale of all its pieces, so its history is kept.
INSERT INTO "InventorySale" ("id", "itemId", "date", "pieces", "pieceIndexes", "weight", "partyName", "createdBy")
SELECT 'mig_' || i."id", i."id", i."saleDate", i."quantity",
       ARRAY(SELECT generate_series(0, i."quantity" - 1)), i."weight", NULL, i."createdBy"
FROM "InventoryItem" i
WHERE i."category" IN ('bangle', 'kaanchain', 'jhumka-latkan', 'bali', 'butti')
  AND i."quantity" > 1
  AND i."saleDate" IS NOT NULL;
