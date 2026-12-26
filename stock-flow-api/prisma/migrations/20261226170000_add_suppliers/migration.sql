BEGIN;

CREATE TABLE "stock_flow"."suppliers" (
    "id" SERIAL NOT NULL,
    "tenantid" INTEGER NOT NULL,
    "suppliercode" VARCHAR(50) NOT NULL,
    "suppliername" VARCHAR(150) NOT NULL,
    "contactperson" VARCHAR(150),
    "email" VARCHAR(150),
    "phonenumber" VARCHAR(12) NOT NULL,
    "gstnumber" VARCHAR(15),
    "cityid" INTEGER,
    "address" VARCHAR(500),
    "postalcode" VARCHAR(6),
    "isactive" BOOLEAN NOT NULL DEFAULT true,
    "createdbyid" INTEGER NOT NULL,
    "updatedbyid" INTEGER,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "suppliers_tenantid_suppliercode_key"
    ON "stock_flow"."suppliers"("tenantid", "suppliercode");
CREATE INDEX "suppliers_tenantid_isactive_idx"
    ON "stock_flow"."suppliers"("tenantid", "isactive");
CREATE INDEX "suppliers_cityid_idx"
    ON "stock_flow"."suppliers"("cityid");
CREATE INDEX "suppliers_createdbyid_idx"
    ON "stock_flow"."suppliers"("createdbyid");
CREATE INDEX "suppliers_updatedbyid_idx"
    ON "stock_flow"."suppliers"("updatedbyid");

ALTER TABLE "stock_flow"."suppliers"
    ADD CONSTRAINT "suppliers_tenantid_fkey"
    FOREIGN KEY ("tenantid") REFERENCES "stock_flow"."tenants"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_flow"."suppliers"
    ADD CONSTRAINT "suppliers_cityid_fkey"
    FOREIGN KEY ("cityid") REFERENCES "stock_flow"."cities"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_flow"."suppliers"
    ADD CONSTRAINT "suppliers_createdbyid_fkey"
    FOREIGN KEY ("createdbyid") REFERENCES "stock_flow"."users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_flow"."suppliers"
    ADD CONSTRAINT "suppliers_updatedbyid_fkey"
    FOREIGN KEY ("updatedbyid") REFERENCES "stock_flow"."users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
