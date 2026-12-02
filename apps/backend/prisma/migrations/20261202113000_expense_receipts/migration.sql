-- CreateTable
CREATE TABLE "expense_receipt" (
    "expenseId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "expense_receipt_pkey" PRIMARY KEY ("expenseId")
);

-- AddForeignKey
ALTER TABLE "expense_receipt" ADD CONSTRAINT "expense_receipt_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
