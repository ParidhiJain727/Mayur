-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL,
    "metal" "Metal" NOT NULL DEFAULT 'GOLD',
    "category" TEXT NOT NULL,
    "srNo" INTEGER,
    "item" TEXT,
    "huids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "quantity" INTEGER,
    "weight" DECIMAL(10,3),
    "purchaseDate" TIMESTAMP(3),
    "saleDate" TIMESTAMP(3),
    "partyName" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryLedgerEntry" (
    "id" TEXT NOT NULL,
    "metal" "Metal" NOT NULL DEFAULT 'GOLD',
    "category" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "plus" DECIMAL(12,3),
    "minus" DECIMAL(12,3),
    "weight" DECIMAL(10,3),
    "quantity" INTEGER,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventoryItem_metal_category_idx" ON "InventoryItem"("metal", "category");

-- CreateIndex
CREATE INDEX "InventoryLedgerEntry_metal_category_idx" ON "InventoryLedgerEntry"("metal", "category");

