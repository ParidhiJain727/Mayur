-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "pieceWeights" JSONB,
ADD COLUMN     "purity" DECIMAL(5,2);


-- Group 1 and Group 2 are merged: every ornament now uses item rows. Move each
-- ledger purchase (a row with no "−") into an item: bought on its date, with
-- its weight (or its "+" when no weight was given) and quantity, numbered
-- after the category's existing sr nos. Any old-gold proof moves with it.
-- Ledger rows with a "−" have no item to belong to and are left untouched.
WITH moved AS (
  SELECT l.*,
         ROW_NUMBER() OVER (PARTITION BY l."metal", l."category" ORDER BY l."date" NULLS LAST, l."createdAt") AS rn
  FROM "InventoryLedgerEntry" l
  WHERE l."minus" IS NULL OR l."minus" = 0
)
INSERT INTO "InventoryItem" ("id", "metal", "category", "srNo", "huids", "quantity", "weight", "purchaseDate", "createdBy", "createdAt", "updatedAt")
SELECT 'led_' || m."id", m."metal", m."category",
       COALESCE((SELECT MAX(i."srNo") FROM "InventoryItem" i WHERE i."metal" = m."metal" AND i."category" = m."category"), 0) + m.rn,
       ARRAY[]::TEXT[], m."quantity", COALESCE(m."weight", m."plus"), m."date", m."createdBy", m."createdAt", CURRENT_TIMESTAMP
FROM moved m;

UPDATE "OldGoldProof"
SET "itemId" = 'led_' || "ledgerEntryId", "ledgerEntryId" = NULL
WHERE "ledgerEntryId" IN (SELECT "id" FROM "InventoryLedgerEntry" WHERE "minus" IS NULL OR "minus" = 0);

DELETE FROM "InventoryLedgerEntry" WHERE "minus" IS NULL OR "minus" = 0;
