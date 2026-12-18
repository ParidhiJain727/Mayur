-- DropForeignKey
ALTER TABLE "FinancierPayment" DROP CONSTRAINT "FinancierPayment_ticketId_fkey";

-- DropIndex
DROP INDEX "FinancierPayment_ticketId_idx";

-- AlterTable
ALTER TABLE "FinancierCollateralMapping" ADD COLUMN     "principal" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "settledAt" TIMESTAMP(3),
ADD COLUMN     "status" "FinancierTicketStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "FinancierPayment" DROP COLUMN "months",
DROP COLUMN "ticketId",
ADD COLUMN     "days" INTEGER,
ADD COLUMN     "mappingId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "FinancierPayment_mappingId_idx" ON "FinancierPayment"("mappingId");

-- AddForeignKey
ALTER TABLE "FinancierPayment" ADD CONSTRAINT "FinancierPayment_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "FinancierCollateralMapping"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Each forwarded item is now its own loan with the financier.
-- 1) Split every ticket's amount across its items, in proportion to each
--    item's own loan amount (equal shares if those are all 0).
WITH s AS (
  SELECT m."id", t."amount",
         c."amountLended" AS lent,
         SUM(c."amountLended") OVER (PARTITION BY m."ticketId") AS total,
         COUNT(*) OVER (PARTITION BY m."ticketId") AS n
  FROM "FinancierCollateralMapping" m
  JOIN "FinancierGirviTicket" t ON t."id" = m."ticketId"
  JOIN "Collateral" c ON c."id" = m."collateralId"
)
UPDATE "FinancierCollateralMapping" m
SET "principal" = CASE WHEN s.total > 0 THEN ROUND(s."amount" * s.lent / s.total, 2)
                       ELSE ROUND(s."amount" / s.n, 2) END
FROM s WHERE s."id" = m."id";

-- 2) Put any rounding difference on the ticket's last item so the parts add up exactly.
WITH tot AS (
  SELECT m."ticketId", SUM(m."principal") AS sum_p, MAX(m."financierItemNo") AS last_no
  FROM "FinancierCollateralMapping" m GROUP BY m."ticketId"
)
UPDATE "FinancierCollateralMapping" m
SET "principal" = m."principal" + (t."amount" - tot.sum_p)
FROM tot, "FinancierGirviTicket" t
WHERE m."ticketId" = tot."ticketId" AND t."id" = m."ticketId" AND m."financierItemNo" = tot.last_no;

-- 3) Items of settled tickets are settled on the same day.
UPDATE "FinancierCollateralMapping" m
SET "status" = 'SETTLED', "settledAt" = t."settledAt"
FROM "FinancierGirviTicket" t
WHERE t."id" = m."ticketId" AND t."status" = 'SETTLED';

-- 4) Rates were entered as % per month; they are now % per year (365 days).
UPDATE "FinancierGirviTicket" SET "interestRate" = "interestRate" * 12;
