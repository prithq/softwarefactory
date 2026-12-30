CREATE TYPE "Delivery" AS ENUM ('AI_ONLY', 'WITH_ENGINEERS');
ALTER TABLE "Project" ADD COLUMN "delivery" "Delivery",
                      ADD COLUMN "callUntil" TIMESTAMP(3);
