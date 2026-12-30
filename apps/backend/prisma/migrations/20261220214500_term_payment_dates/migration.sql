ALTER TABLE "event" ADD COLUMN "isPaymentDateFixed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "term" ADD COLUMN "paymentDueOn" DATE;

CREATE TABLE "term_payment_date_change" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "previousDueOn" DATE,
    "changedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "term_payment_date_change_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "term_payment_date_change_termId_changedAt_idx"
    ON "term_payment_date_change"("termId", "changedAt");

ALTER TABLE "term_payment_date_change"
    ADD CONSTRAINT "term_payment_date_change_termId_fkey"
    FOREIGN KEY ("termId") REFERENCES "term"("id") ON DELETE CASCADE ON UPDATE CASCADE;
