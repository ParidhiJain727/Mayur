-- CreateTable
CREATE TABLE "Ushina" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ushina_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Ushina_date_idx" ON "Ushina"("date");
