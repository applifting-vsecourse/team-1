ALTER TABLE "expense_receipt"
  ADD COLUMN "id" TEXT,
  ADD COLUMN "position" INTEGER;

-- Existing receipts retain their linkage and use the expense ID as the legacy slot.
UPDATE "expense_receipt" SET "id" = "expenseId", "position" = 0;

ALTER TABLE "expense_receipt"
  ALTER COLUMN "id" SET NOT NULL,
  ALTER COLUMN "position" SET NOT NULL,
  DROP CONSTRAINT "expense_receipt_pkey",
  ADD CONSTRAINT "expense_receipt_pkey" PRIMARY KEY ("id");

CREATE UNIQUE INDEX "expense_receipt_expenseId_position_key" ON "expense_receipt"("expenseId", "position");
