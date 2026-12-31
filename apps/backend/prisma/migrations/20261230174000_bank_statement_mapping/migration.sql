-- CreateTable
CREATE TABLE "bank_statement_mapping" (
    "organizationId" TEXT NOT NULL,
    "headerHash" TEXT NOT NULL,
    "columns" JSONB NOT NULL,

    CONSTRAINT "bank_statement_mapping_pkey" PRIMARY KEY ("organizationId","headerHash")
);

-- AddForeignKey
ALTER TABLE "bank_statement_mapping" ADD CONSTRAINT "bank_statement_mapping_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
