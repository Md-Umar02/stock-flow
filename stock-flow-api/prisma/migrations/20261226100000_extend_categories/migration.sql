BEGIN;
ALTER TABLE "stock_flow"."category" ADD COLUMN "isactive" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "createdbyid" INTEGER, ADD COLUMN "updatedbyid" INTEGER;
ALTER TABLE "stock_flow"."category" DROP CONSTRAINT IF EXISTS "category_name_key";
CREATE UNIQUE INDEX "category_name_lower_key" ON "stock_flow"."category" (LOWER("name"));
CREATE INDEX "category_isactive_idx" ON "stock_flow"."category" ("isactive");
CREATE INDEX "category_createdbyid_idx" ON "stock_flow"."category" ("createdbyid");
CREATE INDEX "category_updatedbyid_idx" ON "stock_flow"."category" ("updatedbyid");
ALTER TABLE "stock_flow"."category" ADD CONSTRAINT "category_createdbyid_fkey" FOREIGN KEY ("createdbyid") REFERENCES "stock_flow"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE, ADD CONSTRAINT "category_updatedbyid_fkey" FOREIGN KEY ("updatedbyid") REFERENCES "stock_flow"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
