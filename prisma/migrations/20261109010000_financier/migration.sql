-- CreateEnum
CREATE TYPE "FinancierTicketStatus" AS ENUM ('ACTIVE', 'SETTLED');

-- CreateTable
CREATE TABLE "FinancierGirviTicket" (
    "id" TEXT NOT NULL,
    "financierName" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "interestRate" DECIMAL(5,2) NOT NULL,
    "status" "FinancierTicketStatus" NOT NULL DEFAULT 'ACTIVE',
    "settledAt" TIMESTAMP(3),
    "principalPaid" DECIMAL(14,2),
    "interestPaid" DECIMAL(14,2),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancierGirviTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancierCollateralMapping" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "collateralId" TEXT NOT NULL,
    "financierItemNo" INTEGER NOT NULL,

    CONSTRAINT "FinancierCollateralMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinancierGirviTicket_financierName_idx" ON "FinancierGirviTicket"("financierName");

-- CreateIndex
CREATE INDEX "FinancierGirviTicket_status_idx" ON "FinancierGirviTicket"("status");

-- CreateIndex
CREATE INDEX "FinancierCollateralMapping_collateralId_idx" ON "FinancierCollateralMapping"("collateralId");

-- CreateIndex
CREATE UNIQUE INDEX "FinancierCollateralMapping_ticketId_financierItemNo_key" ON "FinancierCollateralMapping"("ticketId", "financierItemNo");

-- CreateIndex
CREATE UNIQUE INDEX "FinancierCollateralMapping_ticketId_collateralId_key" ON "FinancierCollateralMapping"("ticketId", "collateralId");

-- AddForeignKey
ALTER TABLE "FinancierCollateralMapping" ADD CONSTRAINT "FinancierCollateralMapping_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "FinancierGirviTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancierCollateralMapping" ADD CONSTRAINT "FinancierCollateralMapping_collateralId_fkey" FOREIGN KEY ("collateralId") REFERENCES "Collateral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

