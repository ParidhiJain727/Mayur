-- CreateEnum
CREATE TYPE "CollateralStatus" AS ENUM ('ACTIVE', 'SETTLED');

-- CreateEnum
CREATE TYPE "Metal" AS ENUM ('GOLD', 'SILVER');

-- CreateEnum
CREATE TYPE "TxnType" AS ENUM ('INTEREST', 'MUDDAL');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT,
    "role" TEXT NOT NULL DEFAULT 'admin',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Collateral" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "goldWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "silverWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "amountLended" DECIMAL(14,2) NOT NULL,
    "borrowingDate" TIMESTAMP(3) NOT NULL,
    "status" "CollateralStatus" NOT NULL DEFAULT 'ACTIVE',
    "note" TEXT,
    "settledAt" TIMESTAMP(3),
    "settledBy" TEXT,
    "signatureData" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collateral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollateralItem" (
    "id" TEXT NOT NULL,
    "collateralId" TEXT NOT NULL,
    "metal" "Metal" NOT NULL,
    "type" TEXT NOT NULL,
    "weight" DECIMAL(10,3),
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,

    CONSTRAINT "CollateralItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "collateralId" TEXT NOT NULL,
    "type" "TxnType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "Customer_name_idx" ON "Customer"("name");

-- CreateIndex
CREATE INDEX "Collateral_customerId_idx" ON "Collateral"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "Collateral_customerId_identifier_key" ON "Collateral"("customerId", "identifier");

-- CreateIndex
CREATE INDEX "Transaction_collateralId_idx" ON "Transaction"("collateralId");

-- AddForeignKey
ALTER TABLE "Collateral" ADD CONSTRAINT "Collateral_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollateralItem" ADD CONSTRAINT "CollateralItem_collateralId_fkey" FOREIGN KEY ("collateralId") REFERENCES "Collateral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_collateralId_fkey" FOREIGN KEY ("collateralId") REFERENCES "Collateral"("id") ON DELETE CASCADE ON UPDATE CASCADE;
