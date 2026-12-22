ALTER TABLE "event" ADD COLUMN "registrationPausedAt" TIMESTAMPTZ(3),
ADD COLUMN "registrationPausedByName" TEXT,
ADD COLUMN "registrationPauseNote" TEXT;
