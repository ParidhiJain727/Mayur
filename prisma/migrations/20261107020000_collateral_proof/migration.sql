-- CreateTable
CREATE TABLE "CollateralProof" (
    "id" TEXT NOT NULL,
    "collateralId" TEXT NOT NULL,
    "idProofPhoto" TEXT,
    "customerPhoto" TEXT,
    "signature" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollateralProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CollateralProof_collateralId_key" ON "CollateralProof"("collateralId");

-- AddForeignKey
ALTER TABLE "CollateralProof" ADD CONSTRAINT "CollateralProof_collateralId_fkey" FOREIGN KEY ("collateralId") REFERENCES "Collateral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

