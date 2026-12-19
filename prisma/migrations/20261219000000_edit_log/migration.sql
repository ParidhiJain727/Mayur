-- The owner's edits to recorded data (what changed, from what to what, by whom).

-- CreateTable
CREATE TABLE "EditLog" (
    "id" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "editedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EditLog_entity_entityId_idx" ON "EditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "EditLog_createdAt_idx" ON "EditLog"("createdAt");
