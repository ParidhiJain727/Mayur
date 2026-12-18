-- Replace the boolean `online` flag with an explicit `eMoney` amount.
-- `amount` stays the full payment (hard cash + e-money); `eMoney` is the
-- non-cash portion, mirrored as an offsetting money-out on the dashboard.
-- For legacy rows an online payment was entirely non-cash, so eMoney = amount.

-- Transaction
ALTER TABLE "Transaction" ADD COLUMN "eMoney" DECIMAL(14,2) NOT NULL DEFAULT 0;
UPDATE "Transaction" SET "eMoney" = "amount" WHERE "online" = true;
ALTER TABLE "Transaction" DROP COLUMN "online";

-- Ushina
ALTER TABLE "Ushina" ADD COLUMN "eMoney" DECIMAL(14,2) NOT NULL DEFAULT 0;
UPDATE "Ushina" SET "eMoney" = "amount" WHERE "online" = true;
ALTER TABLE "Ushina" DROP COLUMN "online";

-- Sale
ALTER TABLE "Sale" ADD COLUMN "eMoney" DECIMAL(14,2) NOT NULL DEFAULT 0;
UPDATE "Sale" SET "eMoney" = "amount" WHERE "online" = true;
ALTER TABLE "Sale" DROP COLUMN "online";
