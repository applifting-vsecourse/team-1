ALTER TABLE "event" ADD COLUMN "mealSchedule" JSONB NOT NULL DEFAULT '[{"id":"breakfast","name":null,"time":"08:00"},{"id":"lunch","name":null,"time":"12:00"},{"id":"dinner","name":null,"time":"18:00"}]';
ALTER TABLE "term" ADD COLUMN "firstMealId" TEXT, ADD COLUMN "lastMealId" TEXT;
