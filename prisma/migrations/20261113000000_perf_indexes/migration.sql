-- Indexes for the columns the dashboard, collection alerts, udhari reminders
-- and financier page filter on.

-- CreateIndex
CREATE INDEX "Collateral_status_idx" ON "Collateral"("status");

-- CreateIndex
CREATE INDEX "Collateral_borrowingDate_idx" ON "Collateral"("borrowingDate");

-- CreateIndex
CREATE INDEX "Transaction_type_date_idx" ON "Transaction"("type", "date");

-- CreateIndex
CREATE INDEX "UdhariSale_settledAt_idx" ON "UdhariSale"("settledAt");

-- CreateIndex
CREATE INDEX "FinancierCollateralMapping_status_idx" ON "FinancierCollateralMapping"("status");
