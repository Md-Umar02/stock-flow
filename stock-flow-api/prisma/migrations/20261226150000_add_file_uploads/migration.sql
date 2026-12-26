BEGIN;

CREATE TABLE "stock_flow"."fileuploads" (
    "id" SERIAL NOT NULL,
    "tenantid" INTEGER NOT NULL,
    "bucketname" VARCHAR(100) NOT NULL,
    "filepath" VARCHAR(255) NOT NULL,
    "originalfilename" VARCHAR(255) NOT NULL,
    "mimetype" VARCHAR(100) NOT NULL,
    "filesize" INTEGER NOT NULL,
    "uploadedbyid" INTEGER NOT NULL,
    "isactive" BOOLEAN NOT NULL DEFAULT true,
    "createdat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedat" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fileuploads_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "fileuploads_bucketname_filepath_key"
    ON "stock_flow"."fileuploads"("bucketname", "filepath");
CREATE INDEX "fileuploads_tenantid_isactive_idx"
    ON "stock_flow"."fileuploads"("tenantid", "isactive");
CREATE INDEX "fileuploads_uploadedbyid_idx"
    ON "stock_flow"."fileuploads"("uploadedbyid");

ALTER TABLE "stock_flow"."fileuploads"
    ADD CONSTRAINT "fileuploads_tenantid_fkey"
    FOREIGN KEY ("tenantid") REFERENCES "stock_flow"."tenants"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_flow"."fileuploads"
    ADD CONSTRAINT "fileuploads_uploadedbyid_fkey"
    FOREIGN KEY ("uploadedbyid") REFERENCES "stock_flow"."users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "stock_flow"."fileuploads" ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL PRIVILEGES ON TABLE "stock_flow"."fileuploads" FROM anon;
        REVOKE ALL PRIVILEGES ON SEQUENCE "stock_flow"."fileuploads_id_seq" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL PRIVILEGES ON TABLE "stock_flow"."fileuploads" FROM authenticated;
        REVOKE ALL PRIVILEGES ON SEQUENCE "stock_flow"."fileuploads_id_seq" FROM authenticated;
    END IF;
END
$$;

COMMIT;
