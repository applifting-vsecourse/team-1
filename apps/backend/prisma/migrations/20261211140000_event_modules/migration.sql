-- Modules of an event (D-320). The default keeps every module on for the events that already exist.
ALTER TABLE "event" ADD COLUMN "paymentsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "documentsLogisticsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "economicsEnabled" BOOLEAN NOT NULL DEFAULT true;
