-- CreateEnum
CREATE TYPE "FinancierPaymentType" AS ENUM ('INTEREST', 'MUDDAL');

-- CreateTable
CREATE TABLE "FinancierPayment" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "type" "FinancierPaymentType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "hardCash" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "eMoney" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "months" INTEGER,
    "interestRate" DECIMAL(5,2),
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinancierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinancierPayment_ticketId_idx" ON "FinancierPayment"("ticketId");

-- AddForeignKey
ALTER TABLE "FinancierPayment" ADD CONSTRAINT "FinancierPayment_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "FinancierGirviTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

